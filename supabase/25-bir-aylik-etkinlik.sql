-- Misafir sayfasında yalnızca önümüzdeki 1 ay içindeki etkinlikler görünür. Üyeler hepsini görür.
create or replace function public.public_events() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', public_code, 'title', title, 'place', place, 'starts_at', starts_at, 'price', price, 'soon', signup = 'soon', 'url', case when signup = 'link' then signup_url end,
    'full', signup = 'form' and capacity is not null and public.seats_taken(id) >= capacity) order by starts_at), '[]')
  from public.events where signup in ('form','link','soon') and signup_open and starts_at > now() and starts_at < now() + interval '1 month'
$$;
