-- Üyenin telefonu: kayıtta alınır, etkinlik formuna dolu gelir. Eski üyeler profilinden ekler.
alter table public.profiles add column phone text check (phone ~ '^\+[0-9]{10,15}$');
create unique index profiles_one_per_phone on public.profiles(phone);  -- bir telefonla tek üyelik

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare first_user boolean; nm text; ph text := new.raw_user_meta_data->>'phone';
begin
  perform pg_advisory_xact_lock(5005);
  select not exists (select 1 from public.profiles) into first_user;
  nm := left(trim(coalesce(new.raw_user_meta_data->>'full_name','')), 80);
  if ph !~ '^\+[0-9]{10,15}$' then ph := null; end if;
  if exists (select 1 from public.profiles where phone = ph) then raise exception 'Bu telefon zaten kayıtlı'; end if;
  if char_length(nm) < 2 then nm := 'İsimsiz üye'; end if;
  insert into public.profiles (id, full_name, email, role, status, phone)
  values (new.id, nm, new.email,
          case when first_user then 'admin' else 'member' end,
          case when first_user then 'active' else 'pending' end,
          ph);
  return new;
end $$;

create function public.set_my_phone(p_phone text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.not_frozen() then raise exception 'Üyeliğin aktif değil'; end if;
  if p_phone is null or p_phone !~ '^\+[0-9]{10,15}$' then raise exception 'Telefonu 05xx xxx xx xx gibi yaz'; end if;
  if exists (select 1 from public.profiles where phone = p_phone and id <> auth.uid()) then raise exception 'Bu telefon başka bir üyede kayıtlı'; end if;
  update public.profiles set phone = p_phone where id = auth.uid();
end $$;
revoke execute on function public.set_my_phone(text) from public, anon, authenticated;
grant execute on function public.set_my_phone(text) to authenticated;

-- Telefonu olmayan üye kendi e-postasıyla etkinliğe kaydolunca numarası profiline de yazılır.
create function public.keep_member_phone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set phone = new.phone where id = new.user_id and phone is null and lower(email) = new.email
    and not exists (select 1 from public.profiles where phone = new.phone);
  return null;
end $$;
revoke execute on function public.keep_member_phone() from public, anon, authenticated;
create trigger on_registration_phone after insert on public.registrations
  for each row when (new.user_id is not null) execute function public.keep_member_phone();

-- Bir etkinliğe aynı telefonla tek kayıt (e-posta kuralı 8. dosyada)
create unique index registrations_one_per_phone on public.registrations(event_id, phone) where status <> 'cancelled';
create or replace function public.register_event(p_code text, p_name text, p_phone text, p_email text, p_consent boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare ev public.events; mail text := lower(trim(p_email)); tok text; ip text; h text; paid boolean;
begin
  if p_consent is not true then raise exception 'Devam etmek için onay kutusunu işaretle'; end if;
  ip := nullif(current_setting('request.headers', true), '')::json->>'cf-connecting-ip';
  if ip is not null then
    delete from public.register_hits where at < now() - interval '1 hour';
    h := encode(extensions.digest(ip || (select cron_secret from public.push_config), 'sha256'), 'hex');
    if (select count(*) from public.register_hits where who = h) >= 40 then raise exception 'Çok fazla deneme yapıldı, bir saat sonra tekrar dene'; end if;
    insert into public.register_hits(who) values (h);
  end if;
  select * into ev from public.events where public_code = p_code and signup = 'form' for update;
  if not found then raise exception 'Etkinlik bulunamadı'; end if;
  if ev.starts_at < now() or not ev.signup_open then raise exception 'Kayıt kapandı'; end if;
  if exists (select 1 from public.registrations where event_id = ev.id and email = mail and status <> 'cancelled')
    then raise exception 'Bu e-postayla zaten kayıt var'; end if;
  if exists (select 1 from public.registrations where event_id = ev.id and phone = p_phone and status <> 'cancelled')
    then raise exception 'Bu telefonla zaten kayıt var'; end if;
  if ev.capacity is not null and public.seats_taken(ev.id) >= ev.capacity then raise exception 'Kontenjan doldu'; end if;
  paid := ev.price is not null;
  insert into public.registrations(event_id, user_id, full_name, phone, email, amount, status, approved_at, staff_due)
  values (ev.id, case when public.is_active() then auth.uid() end, trim(p_name), p_phone, mail, ev.price,
    case when paid then 'waiting' else 'approved' end, case when paid then null else now() end, not paid)
  returning token into tok;
  return tok;
end $$;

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
