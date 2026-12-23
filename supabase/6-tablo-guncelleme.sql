-- Google Sheet: saat başı yenileme ve panelden "şimdi güncelle" isteği.
-- Tablodaki kod 5 dakikada bir export_due sorar; sırası geldiyse export_data ile kayıtları alır.
alter table public.push_config add column export_requested_at timestamptz, add column export_done_at timestamptz;

create function public.valid_export_key(p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_key is not null and exists (select 1 from public.push_config
    where export_hash = encode(extensions.digest(p_key, 'sha256'), 'hex'))
$$;

create function public.export_due(p_key text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.valid_export_key(p_key) then raise exception 'Anahtar geçersiz'; end if;
  return (select export_done_at is null or coalesce(export_requested_at > export_done_at, false)
      or date_trunc('hour', export_done_at) < date_trunc('hour', now()) from public.push_config);
end $$;

create function public.admin_request_export() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Yetkin yok'; end if;
  update public.push_config set export_requested_at = now() where id and export_hash is not null;
  if not found then raise exception 'Önce tabloyu bağla'; end if;
end $$;

create function public.admin_export_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Yetkin yok'; end if;
  return (select jsonb_build_object('connected', export_hash is not null, 'done_at', export_done_at,
    'waiting', coalesce(export_requested_at > coalesce(export_done_at, '-infinity'), false)) from public.push_config);
end $$;

-- Kayıtları veren işlev artık son güncelleme zamanını da yazar.
alter function public.export_data(text) rename to export_rows;
alter function public.export_rows(text) volatile;
revoke execute on function public.export_rows(text) from public, anon, authenticated;
create function public.export_data(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d jsonb;
begin
  d := public.export_rows(p_key);  -- anahtar geçersizse burada durur
  update public.push_config set export_done_at = clock_timestamp() where id;
  return d;
end $$;

revoke execute on function public.valid_export_key(text), public.export_due(text), public.export_data(text),
  public.admin_request_export(), public.admin_export_status() from public, anon, authenticated;
grant execute on function public.export_due(text), public.export_data(text) to anon;
grant execute on function public.admin_request_export(), public.admin_export_status() to authenticated;
