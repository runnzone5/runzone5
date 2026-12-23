-- Bildirim anahtarları ve zamanlayıcı şifresi. Yalnızca sunucu okuyabilir; uygulamadan erişilemez.
create table public.push_config (
  id boolean primary key default true check (id),
  vapid_public text,
  vapid_private text,
  cron_secret text not null default encode(extensions.gen_random_bytes(32), 'hex')
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;
grant select, update on public.push_config to service_role;
insert into public.push_config default values;

create extension if not exists pg_cron;
create extension if not exists pg_net;
