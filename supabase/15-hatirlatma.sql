-- Hatırlatma bildirimleri (Türkiye saati):
--   Program: koşu günü 10.00. 11.00'den önce başlayan program için bir akşam önce 20.00.
--   Etkinlik: bir gün önce 10.00, yalnızca katılanlara.
-- Saati kaçan hatırlatma yarım saat içinde gönderilmezse gönderilmez. Günü değişen program yeniden hatırlatılır.
alter table public.sessions add column reminded_for date;
alter table public.events add column reminded_for date;

create function public.due_reminders(p_now timestamptz default now())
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
$$;

-- Tek adımda sahiplenir: aynı hatırlatma iki kez gitmez.
create function public.claim_reminders(p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  perform pg_advisory_xact_lock(5006);
  select coalesce(jsonb_agg(to_jsonb(d)), '[]') into r from public.due_reminders(p_now) d;
  update public.sessions set reminded_for = day where id in (select (x->>'id')::bigint from jsonb_array_elements(r) x where x->>'kind' = 'program');
  update public.events set reminded_for = (starts_at at time zone 'Europe/Istanbul')::date
    where id in (select (x->>'id')::bigint from jsonb_array_elements(r) x where x->>'kind' = 'etkinlik');
  return r;
end $$;
revoke execute on function public.due_reminders(timestamptz), public.claim_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.due_reminders(timestamptz), public.claim_reminders(timestamptz) to service_role;
