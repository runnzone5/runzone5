-- Giriş ekranındaki "Misafir olarak katıl": kaydı açık, formlu etkinliklerin herkese açık listesi
create function public.public_events() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', public_code, 'title', title, 'place', place, 'starts_at', starts_at, 'price', price,
    'full', capacity is not null and public.seats_taken(id) >= capacity) order by starts_at), '[]')
  from public.events where signup = 'form' and signup_open and starts_at > now()
$$;
revoke execute on function public.public_events() from public, anon, authenticated;
grant execute on function public.public_events() to anon, authenticated;
