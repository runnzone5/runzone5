-- Tanıtım yazısı ve sponsorlar: onay bekleyenler de görür, yalnızca Admin düzenler.
create function public.not_frozen() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status in ('pending','active'))
$$;

create table public.site_info (
  id boolean primary key default true check (id),
  about text not null default '' check (char_length(about) <= 4000)
);
insert into public.site_info (about) values ('RunZone5''e hoş geldin! Üyeliğin onaylanınca haftalık program, etkinlikler, duyurular ve kendi panon açılacak.');

create table public.sponsors (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 80),
  detail text not null default '' check (char_length(detail) <= 300),
  url text check (url ~ '^https?://[^\s"<>]+$' and char_length(url) <= 300),
  logo text check (logo ~ '^data:image/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$' and char_length(logo) <= 200000),
  sort int not null default 0
);
alter table public.site_info enable row level security;
alter table public.sponsors enable row level security;
create policy si_read on public.site_info for select to authenticated using (public.not_frozen());
create policy si_edit on public.site_info for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy sp_read on public.sponsors for select to authenticated using (public.not_frozen());
create policy sp_edit on public.sponsors for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.site_info, public.sponsors from anon, authenticated;
grant select, update on public.site_info to authenticated;
grant select, insert, update, delete on public.sponsors to authenticated;
grant all on public.site_info, public.sponsors to service_role;
grant usage on all sequences in schema public to authenticated, service_role;

-- Onaylanan üyeye bir kez "hoş geldin" bildirimi
alter table public.profiles add column welcome_due boolean not null default false;
create function public.mark_welcome() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.status = 'pending' and new.status = 'active' then new.welcome_due := true; end if;
  return new;
end $$;
create trigger on_member_approved before update of status on public.profiles
  for each row execute function public.mark_welcome();

-- Onay bekleyen de bildirime izin verebilsin (duyurular yine yalnızca aktif üyelere gider)
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.not_frozen() then raise exception 'Üyeliğin aktif değil'; end if;
  -- Yalnızca bilinen bildirim sunucuları kabul edilir.
  if p_endpoint !~ '^https://([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
    then raise exception 'Bu tarayıcının bildirim servisi desteklenmiyor'; end if;
  insert into public.push_subscriptions(endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

revoke execute on function public.not_frozen(), public.mark_welcome() from public, anon, authenticated;
grant execute on function public.not_frozen() to authenticated;
