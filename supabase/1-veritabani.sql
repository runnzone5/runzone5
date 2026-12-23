-- RunZone5 veritabanı. Supabase > SQL Editor'a tamamını yapıştırıp bir kez çalıştırın.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 80),
  email text not null,
  role text not null default 'member' check (role in ('member','admin')),
  status text not null default 'pending' check (status in ('pending','active','frozen')),
  group_name text check (char_length(group_name) <= 40),
  created_at timestamptz not null default now()
);

create table public.sessions (
  id bigint generated always as identity primary key,
  day date not null,
  start_time time,
  title text not null check (char_length(title) between 1 and 120),
  detail text not null default '' check (char_length(detail) <= 2000),
  place text not null default '' check (char_length(place) <= 200),
  group_name text check (char_length(group_name) <= 40)  -- boşsa herkes
);
create index on public.sessions(day);

create table public.announcements (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 4000),
  publish_at timestamptz not null default now(),
  notified_at timestamptz
);

create table public.events (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 120),
  detail text not null default '' check (char_length(detail) <= 4000),
  place text not null default '' check (char_length(place) <= 200),
  starts_at timestamptz not null,
  capacity int check (capacity > 0)  -- boşsa sınırsız
);

create table public.event_participants (
  event_id bigint not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create table public.runs (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  km numeric(6,2) not null check (km > 0 and km <= 500),
  note text not null default '' check (char_length(note) <= 200)
);
create index on public.runs(user_id, day);

create table public.goals (
  user_id uuid not null references public.profiles(id) on delete cascade,
  period text not null check (period in ('week','month')),
  km numeric(6,1) not null check (km > 0 and km <= 3000),
  primary key (user_id, period)
);

create table public.bests (
  user_id uuid not null references public.profiles(id) on delete cascade,
  distance text not null check (distance in ('5K','10K','21K','42K')),
  seconds int not null check (seconds between 600 and 86400),
  day date,
  primary key (user_id, distance)
);

create table public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- Yetki yardımcıları -------------------------------------------------------
create function public.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'active')
$$;
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'active' and role = 'admin')
$$;
create function public.my_group() returns text
language sql stable security definer set search_path = '' as $$
  select group_name from public.profiles where id = auth.uid()
$$;

-- Kayıt olunca profil aç. İlk kayıt yönetici olur, sonrakiler onay bekler.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare first_user boolean; nm text;
begin
  perform pg_advisory_xact_lock(5005);
  select not exists (select 1 from public.profiles) into first_user;
  nm := left(trim(coalesce(new.raw_user_meta_data->>'full_name','')), 80);
  if char_length(nm) < 2 then nm := 'İsimsiz üye'; end if;
  insert into public.profiles (id, full_name, email, role, status)
  values (new.id, nm, new.email,
          case when first_user then 'admin' else 'member' end,
          case when first_user then 'active' else 'pending' end);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- İşlemler -----------------------------------------------------------------
create function public.list_events()
returns table (id bigint, title text, detail text, place text, starts_at timestamptz, capacity int, joined_count bigint, joined boolean)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.detail, e.place, e.starts_at, e.capacity,
    (select count(*) from public.event_participants p where p.event_id = e.id),
    exists (select 1 from public.event_participants p where p.event_id = e.id and p.user_id = auth.uid())
  from public.events e where public.is_active() order by e.starts_at
$$;

create function public.join_event(p_event bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare ev public.events;
begin
  if not public.is_active() then raise exception 'Üyeliğin aktif değil'; end if;
  select * into ev from public.events where id = p_event for update;
  if not found then raise exception 'Etkinlik bulunamadı'; end if;
  if ev.starts_at < now() then raise exception 'Etkinlik başladı, kayıt kapandı'; end if;
  if exists (select 1 from public.event_participants where event_id = p_event and user_id = auth.uid()) then return; end if;
  if ev.capacity is not null and (select count(*) from public.event_participants where event_id = p_event) >= ev.capacity
    then raise exception 'Kontenjan doldu'; end if;
  insert into public.event_participants(event_id, user_id) values (p_event, auth.uid());
end $$;

create function public.save_push(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_active() then raise exception 'Üyeliğin aktif değil'; end if;
  -- Yalnızca bilinen bildirim sunucuları kabul edilir.
  if p_endpoint !~ '^https://([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
    then raise exception 'Bu tarayıcının bildirim servisi desteklenmiyor'; end if;
  insert into public.push_subscriptions(endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

create function public.admin_update_member(p_id uuid, p_name text, p_role text, p_status text, p_group text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Yetkin yok'; end if;
  if p_id = auth.uid() and (p_role <> 'admin' or p_status <> 'active')
    then raise exception 'Kendi yöneticiliğini kaldıramazsın'; end if;
  update public.profiles set full_name = trim(p_name), role = p_role, status = p_status,
    group_name = nullif(trim(p_group), '') where id = p_id;
end $$;

-- Üye kendi hesabını, yönetici başkasının hesabını siler (tüm verisiyle).
create function public.delete_member(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (p_id = auth.uid() or public.is_admin()) then raise exception 'Yetkin yok'; end if;
  if p_id = auth.uid() and public.is_admin() then raise exception 'Yönetici kendi hesabını silemez'; end if;
  delete from auth.users where id = p_id;
end $$;

-- Satır güvenliği ----------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.sessions enable row level security;
alter table public.announcements enable row level security;
alter table public.events enable row level security;
alter table public.event_participants enable row level security;
alter table public.runs enable row level security;
alter table public.goals enable row level security;
alter table public.bests enable row level security;
alter table public.push_subscriptions enable row level security;

create policy p_read on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());

create policy s_read on public.sessions for select to authenticated
  using (public.is_admin() or (public.is_active() and (group_name is null or group_name = public.my_group())));
create policy s_admin on public.sessions for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy a_read on public.announcements for select to authenticated using (public.is_active() and publish_at <= now());
create policy a_admin on public.announcements for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy e_admin on public.events for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy ep_admin on public.event_participants for select to authenticated using (public.is_admin());
create policy ep_leave on public.event_participants for delete to authenticated
  using (public.is_admin() or (user_id = auth.uid() and public.is_active()));
create policy ep_own on public.event_participants for select to authenticated using (user_id = auth.uid());

create policy r_all on public.runs for all to authenticated
  using (public.is_admin() or (user_id = auth.uid() and public.is_active()))
  with check (public.is_admin() or (user_id = auth.uid() and public.is_active()));

create policy g_read on public.goals for select to authenticated using (user_id = auth.uid() and public.is_active());
create policy g_admin on public.goals for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy b_all on public.bests for all to authenticated
  using (public.is_admin() or (user_id = auth.uid() and public.is_active()))
  with check (public.is_admin() or (user_id = auth.uid() and public.is_active()));

create policy ps_read on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create policy ps_del on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

-- Tablo ve işlev izinleri: giriş yapmamış kişiye hiçbir şey açık değil.
revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.sessions, public.announcements, public.events,
  public.runs, public.goals, public.bests to authenticated;
grant select, delete on public.event_participants, public.push_subscriptions to authenticated;
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to authenticated, service_role;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
