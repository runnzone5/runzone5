-- Misafir sayfasındaki haftalık antrenman günleri: [{"day":"Salı","time":"19:45","place":"adres"}] ve altındaki not
alter table public.site_info
  add column training jsonb not null default '[]' check (jsonb_typeof(training) = 'array' and length(training::text) <= 4000),
  add column training_note text not null default '' check (char_length(training_note) <= 500);

create or replace function public.public_showcase() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('slogan', i.slogan, 'intro', i.intro, 'benefits', i.benefits, 'facts', i.facts, 'training', i.training, 'training_note', i.training_note,
    'sponsors', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'detail', detail, 'url', url, 'logo', logo) order by sort, id), '[]') from public.sponsors),
    'codes', (select coalesce(jsonb_agg(jsonb_build_object('race', race, 'discount', discount, 'valid_until', valid_until) order by valid_until, id), '[]')
      from public.race_codes where valid_until is null or valid_until >= (now() at time zone 'Europe/Istanbul')::date))
  from public.site_info i
$$;
