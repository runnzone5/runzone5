-- Yönetim > Strava: gönderi metni hazırlama izni. Yalnızca Coach ve Kaptan vasfına verilebilir.
alter table public.profiles drop constraint profiles_perms_check;
alter table public.profiles add constraint profiles_perms_check
  check (perms <@ array['uyeler','program','duyurular','etkinlikler','hedefler','hatirlatma']);
alter table public.profiles add constraint hatirlatma_vasfi
  check (not ('hatirlatma' = any(perms)) or lower(coalesce(title, '')) in ('coach','kaptan'));
