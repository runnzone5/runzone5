-- Antrenmana "Geliyorum" (her üye) ve yoklama (Admin, Kaptan, Coach).
-- Tabloya doğrudan erişim yok, her şey aşağıdaki işlevlerden geçer.
create table public.attendance (
  session_id bigint not null references public.sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  going boolean not null default false,
  came boolean not null default false,
  primary key (session_id, user_id)
);
create index attendance_user on public.attendance (user_id);
alter table public.attendance enable row level security;
revoke all on public.attendance from anon, authenticated;
grant all on public.attendance to service_role;

-- Üye: sayıyı, kendi durumunu ve vasfı olanların (Pacer, Kaptan, Coach) adını görür. Bütün adlar yalnızca is_lead() olana döner.
create function public.list_going(p_from date, p_to date)
returns table(session_id bigint, going int, mine boolean, leads text[], names text[])
language sql stable security definer set search_path = '' as $$
  select a.session_id, count(*)::int, bool_or(a.user_id = auth.uid()),
    coalesce(array_agg(p.full_name || ' (' || p.title || ')' order by p.full_name) filter (where coalesce(p.title, '') <> ''), '{}'),
    case when public.is_lead() then array_agg(p.full_name order by p.full_name) end
  from public.attendance a join public.sessions s on s.id = a.session_id join public.profiles p on p.id = a.user_id
  where a.going and p.status = 'active' and s.day between p_from and p_to and public.is_active()
    and (s.group_name is null or s.group_name = public.my_group() or public.can('program') or public.is_lead())
  group by a.session_id
$$;
create function public.set_going(p_session bigint, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.sessions;
begin
  if not public.is_active() then raise exception 'Bu işlem için yetkin yok'; end if;
  select * into s from public.sessions where id = p_session;
  if s.id is null or not (s.group_name is null or s.group_name is not distinct from public.my_group()) then raise exception 'Program bulunamadı'; end if;
  if s.day < (now() at time zone 'Europe/Istanbul')::date then raise exception 'Bu antrenman geçti'; end if;
  insert into public.attendance (session_id, user_id, going) values (p_session, auth.uid(), p_on)
    on conflict (session_id, user_id) do update set going = excluded.going;
end $$;

create function public.roll(p_session bigint)
returns table(user_id uuid, full_name text, title text, going boolean, came boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.title, coalesce(a.going, false), coalesce(a.came, false)
  from public.sessions s cross join public.profiles p left join public.attendance a on a.session_id = s.id and a.user_id = p.id
  where s.id = p_session and public.is_lead() and ((p.status = 'active' and (s.group_name is null or s.group_name = p.group_name)) or a.came)
  order by p.full_name
$$;
create function public.set_came(p_session bigint, p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_lead() then raise exception 'Bu işlem için yetkin yok'; end if;
  if not exists (select 1 from public.sessions where id = p_session and day <= (now() at time zone 'Europe/Istanbul')::date) then raise exception 'Yoklama antrenman günü alınır'; end if;
  insert into public.attendance (session_id, user_id, came) values (p_session, p_user, p_on)
    on conflict (session_id, user_id) do update set came = excluded.came;
end $$;
-- Yoklama alınmış en az 3 antrenmana rağmen 21 gündür gelmeyenler. Telefon yalnızca üye izni olana döner.
create function public.absentees() returns jsonb
language sql stable security definer set search_path = '' as $$
  with t as (select (now() at time zone 'Europe/Istanbul')::date as d),
  c as (select a.user_id, a.session_id, s.day from public.attendance a join public.sessions s on s.id = a.session_id where a.came),
  n as (select count(distinct session_id)::int as taken from c, t where c.day > t.d - 21)
  select case when public.is_lead() then jsonb_build_object('taken', n.taken, 'list', case when n.taken < 3 then '[]'::jsonb else
    (select coalesce(jsonb_agg(jsonb_build_object('name', x.full_name, 'last', x.last, 'phone', case when public.can('uyeler') then x.phone end) order by x.last nulls first, x.full_name), '[]')
     from (select p.full_name, p.phone, (select max(day) from c where c.user_id = p.id) as last from public.profiles p, t
       where p.status = 'active' and p.role <> 'admin' and (p.created_at at time zone 'Europe/Istanbul')::date <= t.d - 21) x, t
     where x.last is null or x.last <= t.d - 21) end) end
  from n
$$;
revoke execute on function public.list_going(date, date), public.set_going(bigint, boolean), public.roll(bigint), public.set_came(bigint, uuid, boolean), public.absentees() from public, anon;
grant execute on function public.list_going(date, date), public.set_going(bigint, boolean), public.roll(bigint), public.set_came(bigint, uuid, boolean), public.absentees() to authenticated;
