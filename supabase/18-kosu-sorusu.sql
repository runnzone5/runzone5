-- Koşu sonrası sorusu: "Koşuya katıldın mı?" O gün koşusunu girmiş olana gitmez.
--   Öğleden önce başlayan koşu: başlangıçtan 3 saat sonra. Akşam koşusu: 1 saat 45 dakika sonra. Saati yazılmamışsa 21.00.
alter table public.sessions add column asked_for date;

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
  return r;
end $$;
