-- Bir kayıtta en çok 3 kişi: kaydı yapan ve adları yazılan 1-2 kişi. Ücret ve kontenjan kişi sayısına göre.
alter table public.registrations add column guests text[] not null default '{}' check (cardinality(guests) <= 2);

create or replace function public.seats_taken(p_event bigint) returns bigint
language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.event_participants where event_id = p_event)
       + (select coalesce(sum(1 + cardinality(guests)), 0) from public.registrations where event_id = p_event and status <> 'cancelled')
$$;

create or replace function public.public_event(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('title', title, 'detail', detail, 'place', place, 'starts_at', starts_at, 'price', price,
    'full', capacity is not null and public.seats_taken(id) >= capacity, 'left', capacity - public.seats_taken(id), 'open', signup_open and starts_at > now())
  from public.events where public_code = p_code and signup = 'form'
$$;

drop function public.register_event(text,text,text,text,boolean);
create function public.register_event(p_code text, p_name text, p_phone text, p_email text, p_consent boolean, p_guests text[] default '{}') returns text
language plpgsql security definer set search_path = '' as $$
declare ev public.events; mail text := lower(trim(p_email)); tok text; ip text; h text; paid boolean; gs text[]; left_ bigint;
begin
  if p_consent is not true then raise exception 'Devam etmek için onay kutusunu işaretle'; end if;
  select coalesce(array_agg(trim(g) order by n), '{}') into gs from unnest(p_guests) with ordinality x(g, n);
  if cardinality(gs) > 2 then raise exception 'Bir kayıtta en çok 3 kişi olabilir'; end if;
  if exists (select 1 from unnest(gs) g where g is null or char_length(g) not between 3 and 80) then raise exception 'Diğer kişilerin adını ve soyadını yaz'; end if;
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
  left_ := ev.capacity - public.seats_taken(ev.id);
  if left_ <= 0 then raise exception 'Kontenjan doldu'; end if;
  if left_ < 1 + cardinality(gs) then raise exception 'Kontenjanda % kişilik yer kaldı', left_; end if;
  paid := ev.price is not null;
  insert into public.registrations(event_id, user_id, full_name, guests, phone, email, amount, status, approved_at, staff_due)
  values (ev.id, case when public.is_active() then auth.uid() end, trim(p_name), gs, p_phone, mail, ev.price * (1 + cardinality(gs)),
    case when paid then 'waiting' else 'approved' end, case when paid then null else now() end, not paid)
  returning token into tok;
  return tok;
end $$;
revoke execute on function public.register_event(text,text,text,text,boolean,text[]) from public, anon, authenticated;
grant execute on function public.register_event(text,text,text,text,boolean,text[]) to anon, authenticated;

create or replace function public.registration_status(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('title', e.title, 'detail', e.detail, 'place', e.place, 'starts_at', e.starts_at,
    'name', r.full_name, 'guests', r.guests, 'status', r.status, 'amount', r.amount, 'ref', 'RZ' || lpad(r.id::text, 4, '0'),
    'iban', case when r.status in ('waiting','declared') then e.iban end,
    'iban_name', case when r.status in ('waiting','declared') then e.iban_name end,
    'pay_note', case when r.status in ('waiting','declared') then e.pay_note end)
  from public.registrations r join public.events e on e.id = r.event_id where r.token = p_token
$$;

-- Tabloda her kişi ayrı satır: RZ0007, RZ0007-2, RZ0007-3. Ücretin toplamı ilk satırda.
create or replace function public.export_rows(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  return public.export_rows_base(p_key) || jsonb_build_object('ozel_dosya', (select event_sheet from public.push_config), 'ozel', (select coalesce(jsonb_agg(jsonb_build_object(
      'ad', e.title || ' ' || to_char(e.starts_at at time zone 'Europe/Istanbul', 'DD.MM.YY'),
      'satirlar', (select coalesce(jsonb_agg(jsonb_build_array('RZ' || lpad(r.id::text, 4, '0') || case when k.n > 1 then '-' || k.n else '' end, k.ad,
          case when k.n = 1 then r.phone end, case when k.n = 1 then r.email end, case when k.n = 1 then r.amount end,
          case r.status when 'waiting' then 'Ödeme bekleniyor' when 'declared' then 'Ödeme bildirildi, kontrol et' when 'approved' then 'Onaylandı' else 'İptal' end,
          case when r.user_id is null or k.n > 1 then 'Misafir' else 'Üye' end,
          to_char(r.created_at at time zone 'Europe/Istanbul', 'YYYY-MM-DD HH24:MI'),
          to_char(r.approved_at at time zone 'Europe/Istanbul', 'YYYY-MM-DD HH24:MI')) order by r.id, k.n), '[]')
        from public.registrations r cross join lateral unnest(array_prepend(r.full_name, r.guests)) with ordinality k(ad, n) where r.event_id = e.id)) order by e.starts_at), '[]')
    from public.events e where e.signup = 'form' and e.starts_at > now() - interval '60 days'));
end $$;
