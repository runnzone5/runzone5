-- Etkinliğin WhatsApp grubu (yalnızca üyeler görür) ve "Kayıt yakında" durumu
alter table public.events drop constraint events_signup_check,
  add column wa_url text check (char_length(wa_url) <= 300 and wa_url ~ '^https://(chat\.whatsapp\.com|whatsapp\.com|www\.whatsapp\.com|wa\.me)/[^\s"<>]+$');
alter table public.events add constraint events_signup_check check (signup in ('simple','form','link','soon'));

drop function public.list_events();
create function public.list_events()
returns table (id bigint, title text, detail text, place text, starts_at timestamptz, capacity integer, joined_count bigint, joined boolean,
  signup text, signup_open boolean, price numeric, public_code text, my_token text, my_status text,
  iban text, iban_name text, pay_note text, declared_count bigint, signup_url text, wa_url text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.detail, e.place, e.starts_at, e.capacity, public.seats_taken(e.id),
    r.id is not null or exists (select 1 from public.event_participants p where p.event_id = e.id and p.user_id = auth.uid()),
    e.signup, e.signup_open, e.price, e.public_code, r.token, r.status,
    case when s.ok then e.iban end, case when s.ok then e.iban_name end, case when s.ok then e.pay_note end,
    case when s.ok then (select count(*) from public.registrations d where d.event_id = e.id and d.status = 'declared') end, e.signup_url, e.wa_url
  from public.events e
  cross join (select public.can('etkinlikler') as ok) s
  left join lateral (select x.id, x.token, x.status from public.registrations x
    where x.event_id = e.id and x.user_id = auth.uid() and x.status <> 'cancelled' order by x.id limit 1) r on true
  where public.is_active() order by e.starts_at
$$;
revoke execute on function public.list_events() from public, anon, authenticated;
grant execute on function public.list_events() to authenticated;
