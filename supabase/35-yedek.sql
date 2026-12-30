-- Haftalık tam yedek: Google Sheet'teki kod haftada bir ister, yalnızca bağlantı anahtarıyla çalışır.
-- push_config (gizli anahtarlar), push_subscriptions ve register_hits yedeğe girmez; şifreler zaten bu tablolarda durmaz.
create function public.backup_data(p_key text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb := '{}'; rows jsonb; t text;
begin
  if not coalesce(public.valid_export_key(p_key), false) then raise exception 'Anahtar geçersiz'; end if;
  for t in select tablename from pg_catalog.pg_tables where schemaname = 'public'
    and tablename not in ('push_config', 'push_subscriptions', 'register_hits') order by tablename loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I x', t) into rows;
    r := r || jsonb_build_object(t, rows);
  end loop;
  return r;
end $$;
revoke execute on function public.backup_data(text) from public;
grant execute on function public.backup_data(text) to anon;  -- yalnızca anahtarla çalışır
