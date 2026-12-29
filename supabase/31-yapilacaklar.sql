-- Yönetim > Hatırlatma: yapılacak işler. Admin, Kaptan ve Coach görür, ekler, tamamlar.
create table public.todos (
  id bigint generated always as identity primary key,
  title text not null check (char_length(trim(title)) between 2 and 200),
  who text not null default '' check (char_length(who) <= 60),
  due date check (due between '2020-01-01' and '2100-01-01'),
  done_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.todos enable row level security;
create policy td_lead on public.todos for all to authenticated using (public.is_lead()) with check (public.is_lead());
revoke all on public.todos from anon, authenticated;
grant select, delete, insert (title, who, due), update (title, who, due, done_at) on public.todos to authenticated;
grant all on public.todos to service_role;
