-- Kaydı başka bir sayfada yapılan etkinlik: "Kayıt ol" düğmesi signup_url adresini açar, uygulama kayıt almaz.
alter table public.events drop constraint events_signup_check, drop constraint price_needs_iban,
  add column signup_url text check (char_length(signup_url) <= 300 and signup_url ~ '^https?://[^\s"<>]+$');
alter table public.events
  add constraint events_signup_check check (signup in ('simple','form','link')),
  add constraint link_needs_url check (signup <> 'link' or signup_url is not null),
  add constraint price_needs_iban check (price is null or signup = 'link' or (iban is not null and iban_name is not null));

drop function public.list_events();
create function public.list_events()
returns table (id bigint, title text, detail text, place text, starts_at timestamptz, capacity integer, joined_count bigint, joined boolean,
  signup text, signup_open boolean, price numeric, public_code text, my_token text, my_status text,
  iban text, iban_name text, pay_note text, declared_count bigint, signup_url text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.detail, e.place, e.starts_at, e.capacity, public.seats_taken(e.id),
    r.id is not null or exists (select 1 from public.event_participants p where p.event_id = e.id and p.user_id = auth.uid()),
    e.signup, e.signup_open, e.price, e.public_code, r.token, r.status,
    case when s.ok then e.iban end, case when s.ok then e.iban_name end, case when s.ok then e.pay_note end,
    case when s.ok then (select count(*) from public.registrations d where d.event_id = e.id and d.status = 'declared') end, e.signup_url
  from public.events e
  cross join (select public.can('etkinlikler') as ok) s
  left join lateral (select x.id, x.token, x.status from public.registrations x
    where x.event_id = e.id and x.user_id = auth.uid() and x.status <> 'cancelled' order by x.id limit 1) r on true
  where public.is_active() order by e.starts_at
$$;
revoke execute on function public.list_events() from public, anon, authenticated;
grant execute on function public.list_events() to authenticated;

create or replace function public.public_event(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('title', title, 'detail', detail, 'place', place, 'starts_at', starts_at, 'price', price, 'url', case when signup = 'link' then signup_url end,
    'full', signup = 'form' and capacity is not null and public.seats_taken(id) >= capacity, 'left', capacity - public.seats_taken(id), 'open', signup_open and starts_at > now())
  from public.events where public_code = p_code and signup in ('form','link')
$$;
create or replace function public.public_events() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', public_code, 'title', title, 'place', place, 'starts_at', starts_at, 'price', price, 'url', case when signup = 'link' then signup_url end,
    'full', signup = 'form' and capacity is not null and public.seats_taken(id) >= capacity) order by starts_at), '[]')
  from public.events where signup in ('form','link') and signup_open and starts_at > now()
$$;

-- Bağlantıya çevrilen etkinliğin uygulamada kalan eski kayıtları tabloda görünmeye devam eder.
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
    from public.events e where (e.signup = 'form' or exists (select 1 from public.registrations z where z.event_id = e.id)) and e.starts_at > now() - interval '60 days'));
end $$;
