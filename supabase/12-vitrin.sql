-- Misafir sayfası (vitrin): slogan, tanıtım, üye avantajları, künye ve yarış indirimleri
alter table public.site_info
  add column slogan text not null default 'Birlikte koşuyoruz' check (char_length(slogan) <= 80),
  add column intro text not null default 'Etkinliklerimize misafir olarak katıl, bizi tanı. Üye olunca program, hedefler ve üyelere özel indirimler de açılır.' check (char_length(intro) <= 1000),
  add column benefits text not null default E'Her hafta hazırlanan antrenman programı\nKişisel pano: haftalık ve aylık hedef km\n5K, 10K, yarı maraton ve maratonda en iyi sürelerin\nDuyurular telefonuna bildirim olarak gelir\nSponsorlarımızdan üyelere özel indirimler' check (char_length(benefits) <= 2000),
  add column facts text not null default '' check (char_length(facts) <= 1500);  -- her satır "Başlık: bilgi"

create table public.race_codes (
  id bigint generated always as identity primary key,
  race text not null check (char_length(race) between 1 and 100),
  discount text not null check (char_length(discount) between 1 and 80),
  code text not null check (char_length(code) between 1 and 60),
  url text check (url ~ '^https?://[^\s"<>]+$' and char_length(url) <= 300),
  valid_until date
);
alter table public.race_codes enable row level security;
create policy rc_read on public.race_codes for select to authenticated using (public.is_active());
create policy rc_edit on public.race_codes for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.race_codes from anon, authenticated;
grant select, insert, update, delete on public.race_codes to authenticated;
grant all on public.race_codes to service_role;
grant usage on all sequences in schema public to authenticated, service_role;

-- Kodun kendisi burada verilmez; yalnızca hangi yarışta ne kadar indirim olduğu görünür.
create function public.public_showcase() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('slogan', i.slogan, 'intro', i.intro, 'benefits', i.benefits, 'facts', i.facts,
    'sponsors', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'detail', detail, 'url', url, 'logo', logo) order by sort, id), '[]') from public.sponsors),
    'codes', (select coalesce(jsonb_agg(jsonb_build_object('race', race, 'discount', discount, 'valid_until', valid_until) order by valid_until, id), '[]')
      from public.race_codes where valid_until is null or valid_until >= (now() at time zone 'Europe/Istanbul')::date))
  from public.site_info i
$$;
revoke execute on function public.public_showcase() from public, anon, authenticated;
grant execute on function public.public_showcase() to anon, authenticated;
