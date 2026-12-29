-- Yoklama vasfı Pacer veya Sosyal Medya olanlar için alınır.
create or replace function public.roll(p_session bigint)
returns table(user_id uuid, full_name text, title text, going boolean, came boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.title, coalesce(a.going, false), coalesce(a.came, false)
  from public.sessions s cross join public.profiles p left join public.attendance a on a.session_id = s.id and a.user_id = p.id
  where s.id = p_session and public.is_lead() and p.status = 'active' and lower(trim(p.title)) in ('pacer', 'sosyal medya')
  order by p.full_name
$$;
create or replace function public.absentees() returns jsonb
language sql stable security definer set search_path = '' as $$
  with t as (select (now() at time zone 'Europe/Istanbul')::date as d),
  c as (select a.user_id, a.session_id, s.day from public.attendance a join public.sessions s on s.id = a.session_id
    join public.profiles p on p.id = a.user_id where a.came and lower(trim(p.title)) in ('pacer', 'sosyal medya')),
  n as (select count(distinct session_id)::int as taken from c, t where c.day > t.d - 21)
  select case when public.is_lead() then jsonb_build_object('taken', n.taken, 'list', case when n.taken < 3 then '[]'::jsonb else
    (select coalesce(jsonb_agg(jsonb_build_object('name', x.full_name, 'last', x.last, 'phone', case when public.can('uyeler') then x.phone end) order by x.last nulls first, x.full_name), '[]')
     from (select p.full_name, p.phone, (select max(day) from c where c.user_id = p.id) as last from public.profiles p, t
       where p.status = 'active' and lower(trim(p.title)) in ('pacer', 'sosyal medya') and (p.created_at at time zone 'Europe/Istanbul')::date <= t.d - 21) x, t
     where x.last is null or x.last <= t.d - 21) end) end
  from n
$$;
