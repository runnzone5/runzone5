-- Yönetim > Hatırlatma: pacer doğum günleri. Admin, Kaptan ve Coach görür, yalnızca Admin düzenler.
-- Kişilerin adı ve tarihi yalnızca veritabanında durur, bu dosyaya yazılmaz.
create table public.birthdays (
  id bigint generated always as identity primary key,
  name text not null check (char_length(trim(name)) between 2 and 80),
  born date not null check (born between '1920-01-01' and '2100-01-01'),
  reminded_for date
);
create function public.is_lead() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'active'
    and (role = 'admin' or lower(trim(coalesce(title, ''))) in ('coach', 'kaptan')))
$$;
alter table public.birthdays enable row level security;
create policy bd_read on public.birthdays for select to authenticated using (public.is_lead());
create policy bd_admin on public.birthdays for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.birthdays from anon, authenticated;
grant select, delete, insert (name, born), update (name, born) on public.birthdays to authenticated;
grant all on public.birthdays to service_role;
revoke execute on function public.is_lead() from public, anon;
grant execute on function public.is_lead() to authenticated;

-- p_from ve sonrasındaki ilk doğum günü. 29 Şubat, artık olmayan yılda 28 Şubat sayılır.
create function public.next_birthday(p_born date, p_from date) returns date
language sql immutable set search_path = '' as $$
  select min(d) from (select (p_born + make_interval(years => extract(year from p_from)::int - extract(year from p_born)::int + n))::date as d from generate_series(0, 1) n) x where d >= p_from
$$;
revoke execute on function public.next_birthday(date, date) from public, anon, authenticated;

-- Doğum gününden bir gün önce 10.00'da bildirim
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
  union all
  select 'dogum', b.id, d.day, 'Yarın doğum günü 🎂', b.name || ', ' || (extract(year from d.day) - extract(year from b.born))::int || ' yaşına giriyor.',
    (select coalesce(array_agg(p.id), '{}') from public.profiles p where p.status = 'active' and (p.role = 'admin' or lower(trim(coalesce(p.title, ''))) in ('coach', 'kaptan')))
  from t cross join public.birthdays b cross join lateral (select public.next_birthday(b.born, t.n::date) as day) d
  where d.day = t.n::date + 1 and t.n::time >= '10:00' and t.n::time < '10:30' and b.reminded_for is distinct from d.day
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
  update public.birthdays b set reminded_for = (x->>'day')::date from jsonb_array_elements(r) x where x->>'kind' = 'dogum' and b.id = (x->>'id')::bigint;
  return r;
end $$;
