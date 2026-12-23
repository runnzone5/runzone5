-- 1) Yeni kayıtta yöneticiye bildirim
alter table public.profiles add column admin_notified_at timestamptz;
update public.profiles set admin_notified_at = now();

-- 2) Yöneticinin geçici şifre vermesi
alter table public.profiles add column must_change_password boolean not null default false;

create function public.admin_reset_password(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  abc constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  b bytea := extensions.gen_random_bytes(10);
  pw text := '';
begin
  if not public.can_manage(p_id) then raise exception 'Yetkin yok'; end if;
  if not exists (select 1 from public.profiles where id = p_id and role = 'member')
    then raise exception 'Yalnızca üyelerin şifresi sıfırlanabilir'; end if;
  for i in 0..9 loop pw := pw || substr(abc, 1 + get_byte(b, i) % length(abc), 1); end loop;
  update auth.users set encrypted_password = extensions.crypt(pw, extensions.gen_salt('bf', 10)), updated_at = now() where id = p_id;
  delete from auth.sessions where user_id = p_id;  -- açık oturumlar kapanır
  update public.profiles set must_change_password = true where id = p_id;
  return pw;
end $$;

create function public.password_changed() returns void
language sql security definer set search_path = '' as $$
  update public.profiles set must_change_password = false where id = auth.uid()
$$;

-- 3) Google Sheet kopyası: anahtarın kendisi değil özeti saklanır
alter table public.push_config add column export_hash text;

create function public.admin_new_export_key() returns text
language plpgsql security definer set search_path = '' as $$
declare k text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if not public.is_admin() then raise exception 'Yetkin yok'; end if;
  update public.push_config set export_hash = encode(extensions.digest(k, 'sha256'), 'hex') where id;
  return k;
end $$;

create function public.export_data(p_key text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_key is null or not exists (select 1 from public.push_config
      where export_hash = encode(extensions.digest(p_key, 'sha256'), 'hex'))
    then raise exception 'Anahtar geçersiz'; end if;
  return jsonb_build_object(
    'uyeler', (select coalesce(jsonb_agg(jsonb_build_array(p.full_name, p.email, p.group_name,
        case p.status when 'active' then 'Aktif' when 'pending' then 'Onay bekliyor' else 'Dondurulmuş' end,
        case p.role when 'admin' then 'Admin' else coalesce(p.title, 'Üye') end,
        (select km from public.goals g where g.user_id = p.id and period = 'week'),
        (select km from public.goals g where g.user_id = p.id and period = 'month'),
        to_char(p.created_at at time zone 'Europe/Istanbul', 'YYYY-MM-DD HH24:MI')) order by p.created_at), '[]') from public.profiles p),
    'kosular', (select coalesce(jsonb_agg(jsonb_build_array(r.day, p.full_name, p.email, r.km, r.note) order by r.day desc, r.id desc), '[]')
        from public.runs r join public.profiles p on p.id = r.user_id),
    'sureler', (select coalesce(jsonb_agg(jsonb_build_array(p.full_name, p.email,
        case b.distance when '21K' then 'Yarı maraton' when '42K' then 'Maraton' else b.distance end,
        to_char(make_interval(secs => b.seconds), 'HH24:MI:SS'), b.day) order by p.full_name, b.seconds), '[]')
        from public.bests b join public.profiles p on p.id = b.user_id),
    'etkinlikler', (select coalesce(jsonb_agg(jsonb_build_array(e.title, to_char(e.starts_at at time zone 'Europe/Istanbul', 'YYYY-MM-DD HH24:MI'),
        p.full_name, p.email, to_char(x.joined_at at time zone 'Europe/Istanbul', 'YYYY-MM-DD HH24:MI')) order by e.starts_at desc, x.joined_at), '[]')
        from public.event_participants x join public.events e on e.id = x.event_id join public.profiles p on p.id = x.user_id));
end $$;

revoke execute on function public.admin_reset_password(uuid), public.password_changed(), public.admin_new_export_key(), public.export_data(text) from public, anon;
grant execute on function public.admin_reset_password(uuid), public.password_changed(), public.admin_new_export_key() to authenticated;
grant execute on function public.export_data(text) to anon;  -- yalnızca anahtarla çalışır
