-- Kayıt formlu ve ücretli etkinlikler. Bağlantıyı alan herkes kaydolabilir.
alter table public.events
  add column signup text not null default 'simple' check (signup in ('simple','form')),
  add column signup_open boolean not null default true,
  add column price numeric(8,2) check (price > 0),
  add column iban text check (iban ~ '^TR[0-9]{24}$'),
  add column iban_name text check (char_length(iban_name) <= 100),
  add column pay_note text not null default '' check (char_length(pay_note) <= 500),
  add column public_code text not null unique default substr(encode(extensions.gen_random_bytes(8), 'hex'), 1, 12),
  add constraint price_needs_iban check (price is null or (iban is not null and iban_name is not null));

create table public.registrations (
  id bigint generated always as identity primary key,
  event_id bigint not null references public.events(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  full_name text not null check (char_length(full_name) between 3 and 80),
  phone text not null check (phone ~ '^\+[0-9]{10,15}$'),
  email text not null check (email ~ '^[^\s@"<>]+@[^\s@"<>]+\.[^\s@"<>]+$' and char_length(email) <= 200),
  amount numeric(8,2),
  status text not null check (status in ('waiting','declared','approved','cancelled')),
  token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  created_at timestamptz not null default now(),
  declared_at timestamptz,
  approved_at timestamptz,
  staff_due boolean not null default false,  -- görevliye bildirim gidecek
  user_due boolean not null default false    -- kayıtlı üyeye bildirim gidecek
);
create unique index registrations_one_per_email on public.registrations(event_id, email) where status <> 'cancelled';
create index on public.registrations(user_id);
alter table public.registrations enable row level security;
revoke all on public.registrations from anon, authenticated;
grant select, delete on public.registrations to authenticated;
grant all on public.registrations to service_role;
create policy rg_staff on public.registrations for select to authenticated using (public.can('etkinlikler'));
create policy rg_del on public.registrations for delete to authenticated using (public.can('etkinlikler'));

-- Aynı ağdan art arda sahte kayıt gelmesin (adresin kendisi değil özeti, bir saat tutulur)
create table public.register_hits (who text not null, at timestamptz not null default now());
create index on public.register_hits(who, at);
alter table public.register_hits enable row level security;
revoke all on public.register_hits from anon, authenticated;

create function public.seats_taken(p_event bigint) returns bigint
language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.event_participants where event_id = p_event)
       + (select count(*) from public.registrations where event_id = p_event and status <> 'cancelled')
$$;

drop function public.list_events();
create function public.list_events()
returns table (id bigint, title text, detail text, place text, starts_at timestamptz, capacity int, joined_count bigint, joined boolean,
  signup text, signup_open boolean, price numeric, public_code text, my_token text, my_status text,
  iban text, iban_name text, pay_note text, declared_count bigint)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.detail, e.place, e.starts_at, e.capacity, public.seats_taken(e.id),
    r.id is not null or exists (select 1 from public.event_participants p where p.event_id = e.id and p.user_id = auth.uid()),
    e.signup, e.signup_open, e.price, e.public_code, r.token, r.status,
    case when s.ok then e.iban end, case when s.ok then e.iban_name end, case when s.ok then e.pay_note end,
    case when s.ok then (select count(*) from public.registrations d where d.event_id = e.id and d.status = 'declared') end
  from public.events e
  cross join (select public.can('etkinlikler') as ok) s
  left join lateral (select x.id, x.token, x.status from public.registrations x
    where x.event_id = e.id and x.user_id = auth.uid() and x.status <> 'cancelled' order by x.id limit 1) r on true
  where public.is_active() order by e.starts_at
$$;

create or replace function public.join_event(p_event bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare ev public.events;
begin
  if not public.is_active() then raise exception 'Üyeliğin aktif değil'; end if;
  select * into ev from public.events where id = p_event for update;
  if not found then raise exception 'Etkinlik bulunamadı'; end if;
  if ev.signup <> 'simple' then raise exception 'Bu etkinlik için kayıt formunu doldurmalısın'; end if;
  if ev.starts_at < now() or not ev.signup_open then raise exception 'Kayıt kapandı'; end if;
  if exists (select 1 from public.event_participants where event_id = p_event and user_id = auth.uid()) then return; end if;
  if ev.capacity is not null and public.seats_taken(p_event) >= ev.capacity then raise exception 'Kontenjan doldu'; end if;
  insert into public.event_participants(event_id, user_id) values (p_event, auth.uid());
end $$;

-- Herkese açık işlevler ------------------------------------------------------
create function public.public_event(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('title', title, 'detail', detail, 'place', place, 'starts_at', starts_at, 'price', price,
    'full', capacity is not null and public.seats_taken(id) >= capacity, 'open', signup_open and starts_at > now())
  from public.events where public_code = p_code and signup = 'form'
$$;

create function public.register_event(p_code text, p_name text, p_phone text, p_email text, p_consent boolean) returns text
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
  if ev.capacity is not null and public.seats_taken(ev.id) >= ev.capacity then raise exception 'Kontenjan doldu'; end if;
  paid := ev.price is not null;
  insert into public.registrations(event_id, user_id, full_name, phone, email, amount, status, approved_at, staff_due)
  values (ev.id, case when public.is_active() then auth.uid() end, trim(p_name), p_phone, mail, ev.price,
    case when paid then 'waiting' else 'approved' end, case when paid then null else now() end, not paid)
  returning token into tok;
  return tok;
end $$;

create function public.registration_status(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('title', e.title, 'detail', e.detail, 'place', e.place, 'starts_at', e.starts_at,
    'name', r.full_name, 'status', r.status, 'amount', r.amount, 'ref', 'RZ' || lpad(r.id::text, 4, '0'),
    'iban', case when r.status in ('waiting','declared') then e.iban end,
    'iban_name', case when r.status in ('waiting','declared') then e.iban_name end,
    'pay_note', case when r.status in ('waiting','declared') then e.pay_note end)
  from public.registrations r join public.events e on e.id = r.event_id where r.token = p_token
$$;

create function public.declare_payment(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.registrations set status = 'declared', declared_at = now(), staff_due = true where token = p_token and status = 'waiting';
  if not found and not exists (select 1 from public.registrations where token = p_token and status in ('declared','approved'))
    then raise exception 'Kayıt bulunamadı veya iptal edilmiş'; end if;
end $$;

create function public.cancel_registration(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.registrations set status = 'cancelled', staff_due = false
    where token = p_token and (status = 'waiting' or (status = 'approved' and amount is null));
  if not found then raise exception 'Ödeme bildirilen kaydı yalnızca yönetici iptal edebilir'; end if;
end $$;

-- Görevli işlemi ---------------------------------------------------------------
create function public.staff_set_registration(p_id bigint, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can('etkinlikler') then raise exception 'Yetkin yok'; end if;
  if p_status not in ('approved','waiting','cancelled') then raise exception 'Geçersiz durum'; end if;
  update public.registrations set status = p_status, staff_due = false,
    approved_at = case when p_status = 'approved' then now() end,
    user_due = (p_status = 'approved' and user_id is not null)
    where id = p_id and status <> 'cancelled' and status <> p_status;
  if not found then raise exception 'Bu kaydın durumu değişmiş, sayfayı yenile'; end if;
end $$;

-- Tablo kopyası: özel etkinlikler, paylaşılabilen ayrı bir dosyaya yazılır (dosya kimliği depoda tutulmaz)
alter table public.push_config add column event_sheet text check (event_sheet ~ '^[A-Za-z0-9_-]{20,80}$');
create function public.staff_event_sheet() returns text
language sql stable security definer set search_path = '' as $$
  select 'https://docs.google.com/spreadsheets/d/' || event_sheet || '/edit' from public.push_config
  where event_sheet is not null and public.can('etkinlikler')
$$;
alter function public.export_rows(text) rename to export_rows_base;
create function public.export_rows(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  return public.export_rows_base(p_key) || jsonb_build_object('ozel_dosya', (select event_sheet from public.push_config), 'ozel', (select coalesce(jsonb_agg(jsonb_build_object(
      'ad', e.title || ' ' || to_char(e.starts_at at time zone 'Europe/Istanbul', 'DD.MM.YY'),
      'satirlar', (select coalesce(jsonb_agg(jsonb_build_array('RZ' || lpad(r.id::text, 4, '0'), r.full_name, r.phone, r.email, r.amount,
          case r.status when 'waiting' then 'Ödeme bekleniyor' when 'declared' then 'Ödeme bildirildi, kontrol et' when 'approved' then 'Onaylandı' else 'İptal' end,
          case when r.user_id is null then 'Misafir' else 'Üye' end,
          to_char(r.created_at at time zone 'Europe/Istanbul', 'YYYY-MM-DD HH24:MI'),
          to_char(r.approved_at at time zone 'Europe/Istanbul', 'YYYY-MM-DD HH24:MI')) order by r.id), '[]')
        from public.registrations r where r.event_id = e.id)) order by e.starts_at), '[]')
    from public.events e where e.signup = 'form' and e.starts_at > now() - interval '60 days'));
end $$;

revoke execute on function public.seats_taken(bigint), public.list_events(), public.public_event(text), public.register_event(text,text,text,text,boolean),
  public.registration_status(text), public.declare_payment(text), public.cancel_registration(text), public.staff_set_registration(bigint,text),
  public.export_rows(text), public.export_rows_base(text), public.staff_event_sheet() from public, anon, authenticated;
grant execute on function public.list_events(), public.staff_event_sheet(), public.staff_set_registration(bigint,text) to authenticated;
grant execute on function public.public_event(text), public.register_event(text,text,text,text,boolean), public.registration_status(text),
  public.declare_payment(text), public.cancel_registration(text) to anon, authenticated;
