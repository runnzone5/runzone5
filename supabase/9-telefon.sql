-- Üyenin telefonu: kayıtta alınır, etkinlik formuna dolu gelir. Eski üyeler profilinden ekler.
alter table public.profiles add column phone text check (phone ~ '^\+[0-9]{10,15}$');

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare first_user boolean; nm text; ph text := new.raw_user_meta_data->>'phone';
begin
  perform pg_advisory_xact_lock(5005);
  select not exists (select 1 from public.profiles) into first_user;
  nm := left(trim(coalesce(new.raw_user_meta_data->>'full_name','')), 80);
  if char_length(nm) < 2 then nm := 'İsimsiz üye'; end if;
  insert into public.profiles (id, full_name, email, role, status, phone)
  values (new.id, nm, new.email,
          case when first_user then 'admin' else 'member' end,
          case when first_user then 'active' else 'pending' end,
          case when ph ~ '^\+[0-9]{10,15}$' then ph end);
  return new;
end $$;

create function public.set_my_phone(p_phone text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.not_frozen() then raise exception 'Üyeliğin aktif değil'; end if;
  if p_phone is null or p_phone !~ '^\+[0-9]{10,15}$' then raise exception 'Telefonu 05xx xxx xx xx gibi yaz'; end if;
  update public.profiles set phone = p_phone where id = auth.uid();
end $$;
revoke execute on function public.set_my_phone(text) from public, anon, authenticated;
grant execute on function public.set_my_phone(text) to authenticated;

-- Telefonu olmayan üye kendi e-postasıyla etkinliğe kaydolunca numarası profiline de yazılır.
create function public.keep_member_phone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set phone = new.phone where id = new.user_id and phone is null and lower(email) = new.email;
  return null;
end $$;
revoke execute on function public.keep_member_phone() from public, anon, authenticated;
create trigger on_registration_phone after insert on public.registrations
  for each row when (new.user_id is not null) execute function public.keep_member_phone();

-- Tablo kopyasında Üyeler sekmesine Telefon sütunu
create or replace function public.export_rows_base(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if p_key is null or not exists (select 1 from public.push_config
      where export_hash = encode(extensions.digest(p_key, 'sha256'), 'hex'))
    then raise exception 'Anahtar geçersiz'; end if;
  return jsonb_build_object(
    'uyeler', (select coalesce(jsonb_agg(jsonb_build_array(p.full_name, p.email, p.phone, p.group_name,
        case p.status when 'active' then 'Aktif' when 'pending' then 'Onay bekliyor' else 'Dondurulmuş' end,
        case p.role when 'admin' then 'Admin' else coalesce(p.title, 'Üye') end,
        (select km from public.goals g where g.user_id = p.id and period = 'week'),
        (select km from public.goals g where g.user_id = p.id and period = 'month'),
        to_char(p.created_at at time zone 'Europe/Istanbul', 'YYYY-MM-DD HH24:MI')) order by p.created_at), '[]') from public.profiles p),
    'kosular', (select coalesce(jsonb_agg(jsonb_build_array(r.day, p.full_name, p.email, r.km, r.note) order by r.day desc, r.id desc), '[]')
        from public.runs r join public.profiles p on p.id = r.user_id),
    'sureler', (select coalesce(jsonb_agg(jsonb_build_array(p.full_name, p.email,
        case b.distance when '21K' then 'Yarı maraton' when '42K' then 'Maraton' else b.distance end,
        to_char(make_interval(secs => b.seconds), 'HH24:MI:SS'), b.day) order by p.full_name, b.seconds), '[]')
        from public.bests b join public.profiles p on p.id = b.user_id),
    'etkinlikler', (select coalesce(jsonb_agg(jsonb_build_array(e.title, to_char(e.starts_at at time zone 'Europe/Istanbul', 'YYYY-MM-DD HH24:MI'),
        p.full_name, p.email, to_char(x.joined_at at time zone 'Europe/Istanbul', 'YYYY-MM-DD HH24:MI')) order by e.starts_at desc, x.joined_at), '[]')
        from public.event_participants x join public.events e on e.id = x.event_id join public.profiles p on p.id = x.user_id));
end $$;
