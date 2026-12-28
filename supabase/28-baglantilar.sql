-- Sosyal medya bağlantıları. guest = false olan (sohbet grubu gibi) yalnızca onaylı üyeye görünür; adresler Yönetim > Tanıtım'dan girilir.
create table public.social_links (
  kind text primary key check (kind in ('instagram', 'strava', 'garmin', 'tiktok', 'whatsapp')),
  url text not null check (url ~ '^https://[^\s<>"]+$' and char_length(url) <= 300),
  guest boolean not null default false
);
alter table public.social_links enable row level security;
create policy sl_read on public.social_links for select to authenticated using (public.is_active() or (guest and public.not_frozen()));
create policy sl_add on public.social_links for insert to authenticated with check (public.is_admin());
create policy sl_edit on public.social_links for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy sl_del on public.social_links for delete to authenticated using (public.is_admin());
revoke all on public.social_links from anon, authenticated;
grant select, insert, update, delete on public.social_links to authenticated;
grant all on public.social_links to service_role;

create or replace function public.public_showcase() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('slogan', i.slogan, 'intro', i.intro, 'benefits', i.benefits, 'facts', i.facts, 'layout', i.layout, 'training', i.training, 'training_note', i.training_note,
    'links', (select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'url', url)), '[]') from public.social_links where guest),
    'sponsors', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'detail', detail, 'url', url, 'logo', logo) order by sort, id), '[]') from public.sponsors),
    'codes', (select coalesce(jsonb_agg(jsonb_build_object('race', race, 'discount', discount, 'valid_until', valid_until) order by valid_until, id), '[]')
      from public.race_codes where valid_until is null or valid_until >= (now() at time zone 'Europe/Istanbul')::date))
  from public.site_info i
$$;
