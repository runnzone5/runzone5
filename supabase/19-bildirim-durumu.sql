-- Bildirimi açık olan üyeler: Yönetim > Üyeler listesinde "Bildirim kapalı" yazabilmek için. Adres ve anahtarlar verilmez.
create function public.push_members() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct user_id from public.push_subscriptions where public.can('uyeler')
$$;
revoke execute on function public.push_members() from public, anon, authenticated;
grant execute on function public.push_members() to authenticated;
