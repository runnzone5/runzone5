-- Misafir sayfasındaki bölümlerin sırası: [{"k":"etkinlik","on":true}, …]. Boşsa varsayılan sıra kullanılır.
alter table public.site_info add column layout jsonb not null default '[]' check (jsonb_typeof(layout) = 'array' and length(layout::text) <= 1000);

create or replace function public.public_showcase() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('slogan', i.slogan, 'intro', i.intro, 'benefits', i.benefits, 'facts', i.facts, 'layout', i.layout, 'training', i.training, 'training_note', i.training_note,
    'sponsors', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'detail', detail, 'url', url, 'logo', logo) order by sort, id), '[]') from public.sponsors),
    'codes', (select coalesce(jsonb_agg(jsonb_build_object('race', race, 'discount', discount, 'valid_until', valid_until) order by valid_until, id), '[]')
      from public.race_codes where valid_until is null or valid_until >= (now() at time zone 'Europe/Istanbul')::date))
  from public.site_info i
$$;

-- Kaydı henüz açılmamış etkinlikler de misafir sayfasında görünür (WhatsApp bağlantısı verilmez).
create or replace function public.public_events() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', public_code, 'title', title, 'place', place, 'starts_at', starts_at, 'price', price, 'soon', signup = 'soon', 'url', case when signup = 'link' then signup_url end,
    'full', signup = 'form' and capacity is not null and public.seats_taken(id) >= capacity) order by starts_at), '[]')
  from public.events where signup in ('form','link','soon') and signup_open and starts_at > now()
$$;
