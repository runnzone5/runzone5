-- Yarış programları: üyeler görür, program izni olan düzenler. WhatsApp bağlantısı herkese açık sayfada yer almaz.
create table public.races (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 120),
  day date not null,
  place text not null default '' check (char_length(place) <= 200),
  program text not null default '' check (char_length(program) <= 8000),
  wa_url text check (char_length(wa_url) <= 300 and wa_url ~ '^https://(chat\.whatsapp\.com|whatsapp\.com|www\.whatsapp\.com|wa\.me)/[^\s"<>]+$'),
  url text check (char_length(url) <= 300 and url ~ '^https?://[^\s"<>]+$')
);
alter table public.races enable row level security;
create policy r_read on public.races for select to authenticated using (public.is_active());
create policy r_edit on public.races for all to authenticated using (public.can('program')) with check (public.can('program'));
revoke all on public.races from anon, authenticated;
grant select, insert, update, delete on public.races to authenticated;
grant all on public.races to service_role;
