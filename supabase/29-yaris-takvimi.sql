-- Yarışlar sekmesi: dört takvimden her sabah toplanan yarışlar, üyenin seçtikleri ve tarama kaydı.
create table public.race_calendar (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 120),
  day date not null,
  end_day date check (end_day > day),
  city text not null default '',
  place text not null default '',
  kind text not null check (kind in ('yol', 'trail')),
  dist text not null default '',
  url text check (url ~ '^https?://[^\s"<>]+$'),
  src jsonb not null default '{}',
  club_id bigint references public.races (id) on delete set null,
  tbc boolean not null default false,
  cancelled boolean not null default false,
  active boolean not null default true,
  fresh_on date,
  seen_on date not null default current_date
);
create index race_calendar_day on public.race_calendar (day);
create table public.race_picks (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  race_id bigint not null references public.race_calendar (id) on delete cascade,
  registered boolean not null default false,
  primary key (user_id, race_id)
);
create index race_picks_race on public.race_picks (race_id);
create table public.race_scans (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  found int not null, added int not null, names text not null default '',
  report jsonb not null default '{}',
  notified boolean not null default false
);
alter table public.race_calendar enable row level security;
alter table public.race_picks enable row level security;
alter table public.race_scans enable row level security;
create policy rc_read on public.race_calendar for select to authenticated using (public.is_active());
create policy rp_own on public.race_picks for all to authenticated using (user_id = auth.uid() and public.is_active()) with check (user_id = auth.uid() and public.is_active());
create policy rs_read on public.race_scans for select to authenticated using (public.can('program'));
revoke all on public.race_calendar, public.race_picks, public.race_scans from anon, authenticated;
grant select on public.race_calendar, public.race_scans to authenticated;
grant select, insert, update, delete on public.race_picks to authenticated;
grant all on public.race_calendar, public.race_picks, public.race_scans to service_role;

-- Herkese açık takvim sayfası (yarislar.html): grubun kendi planı ve kimin ne seçtiği dönmez
create function public.public_races() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'races', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'day', day, 'end_day', end_day, 'city', city, 'place', place, 'kind', kind, 'dist', dist, 'url', url, 'tbc', tbc, 'cancelled', cancelled, 'fresh_on', fresh_on) order by day, name), '[]')
      from public.race_calendar where active and day >= (now() at time zone 'Europe/Istanbul')::date and src - 'rz' <> '{}'::jsonb),
    'scan', (select jsonb_build_object('at', at, 'report', report) from public.race_scans order by id desc limit 1))
$$;
revoke execute on function public.public_races() from public;
grant execute on function public.public_races() to anon, authenticated;

-- Yeni yarış bulununca yöneticiye ve program izni olanlara bir kez bildirim
create or replace function public.due_reminders(p_now timestamptz default now())
returns table(kind text, id bigint, day date, title text, body text, users uuid[])
language sql stable security definer set search_path = '' as $$
  with t as (select p_now at time zone 'Europe/Istanbul' as n),
  s as (select x.*, coalesce(x.start_time < '11:00', false) as early from public.sessions x where x.reminded_for is distinct from x.day)
  select 'program', s.id, s.day, s.title,
    concat_ws(', ', concat_ws(' ', case when s.early then 'Yarın' else 'Bugün' end, to_char(s.start_time, 'HH24:MI')), nullif(s.place, '')),
    (select coalesce(array_agg(p.id), '{}') from public.profiles p where p.status = 'active' and (s.group_name is null or s.group_name = p.group_name))
  from s, t where t.n >= (case when s.early then s.day - 1 + time '20:00' else s.day + time '10:00' end)
    and t.n < (case when s.early then s.day - 1 + time '20:30' else s.day + time '10:30' end)
  union all
  select 'etkinlik', e.id, l.d, e.title, concat_ws(', ', 'Yarın ' || to_char(e.starts_at at time zone 'Europe/Istanbul', 'HH24:MI'), nullif(e.place, '')),
    (select coalesce(array_agg(distinct u.user_id), '{}') from (
      select user_id from public.event_participants where event_id = e.id
      union select user_id from public.registrations where event_id = e.id and user_id is not null and status <> 'cancelled') u)
  from public.events e cross join t cross join lateral (select (e.starts_at at time zone 'Europe/Istanbul')::date as d) l
  where e.reminded_for is distinct from l.d and t.n >= l.d - 1 + time '10:00' and t.n < l.d - 1 + time '10:30'
  union all
  select 'kosu', x.id, x.day, 'Koşuya katıldın mı?', 'Kaç km koştun? Dokun, yaz.',
    (select coalesce(array_agg(p.id), '{}') from public.profiles p where p.status = 'active' and (x.group_name is null or x.group_name = p.group_name)
      and not exists (select 1 from public.runs r where r.user_id = p.id and r.day = x.day))
  from public.sessions x cross join t
    cross join lateral (select case when x.start_time is null then x.day + time '21:00' when x.start_time < '12:00' then x.day + x.start_time + interval '3 hours' else x.day + x.start_time + interval '105 minutes' end as at) a
  where x.asked_for is distinct from x.day and t.n >= a.at and t.n < a.at + interval '30 minutes'
  union all
  select 'seri', 0, t.n::date, 'Haftan tamamlanmak üzere', 'Bu hafta 1 koşun var. Bir koşu daha ekle, haftan tamamlansın.', w.users
  from t cross join public.push_config c cross join lateral (
    select coalesce(array_agg(p.id), '{}') as users from public.profiles p where p.status = 'active'
      and (select count(distinct r.day) from public.runs r where r.user_id = p.id and r.km >= 2 and r.day between t.n::date - 6 and t.n::date) = 1) w
  where extract(isodow from t.n) = 7 and t.n::time >= '16:00' and t.n::time < '16:30' and c.streak_for is distinct from t.n::date
  union all
  select 'yaris', s.id, t.n::date, case when s.added = 1 then 'Takvime yeni yarış eklendi' else 'Takvime ' || s.added || ' yeni yarış eklendi' end, left(s.names, 180),
    (select coalesce(array_agg(p.id), '{}') from public.profiles p where p.status = 'active' and (p.role = 'admin' or 'program' = any (p.perms)))
  from t cross join public.race_scans s where s.added > 0 and not s.notified and s.at > p_now - interval '6 hours'
$$;

create or replace function public.claim_reminders(p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  perform pg_advisory_xact_lock(5006);
  select coalesce(jsonb_agg(to_jsonb(d)), '[]') into r from public.due_reminders(p_now) d;
  update public.sessions set reminded_for = day where id in (select (x->>'id')::bigint from jsonb_array_elements(r) x where x->>'kind' = 'program');
  update public.sessions set asked_for = day where id in (select (x->>'id')::bigint from jsonb_array_elements(r) x where x->>'kind' = 'kosu');
  update public.events set reminded_for = (starts_at at time zone 'Europe/Istanbul')::date
    where id in (select (x->>'id')::bigint from jsonb_array_elements(r) x where x->>'kind' = 'etkinlik');
  update public.push_config set streak_for = (p_now at time zone 'Europe/Istanbul')::date
    where exists (select 1 from jsonb_array_elements(r) x where x->>'kind' = 'seri');
  update public.race_scans set notified = true where id in (select (x->>'id')::bigint from jsonb_array_elements(r) x where x->>'kind' = 'yaris');
  return r;
end $$;

-- cron: her sabah 07.00 (UTC 04.00)
-- select cron.schedule('yaris-taramasi', '0 4 * * *', $c$ select net.http_post(url := 'https://PROJE.supabase.co/functions/v1/yarislar', body := '{}'::jsonb,
--   headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select cron_secret from public.push_config)), timeout_milliseconds := 60000) $c$);
