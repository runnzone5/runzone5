-- Yarış bilgileri: indirim kodu (yoksa durumu), kayıt notu, servis ve "Başlık: bilgi" satırları
alter table public.races
  add column code text check (char_length(code) between 1 and 60),
  add column code_note text not null default '' check (char_length(code_note) <= 120),
  add column url_note text not null default '' check (char_length(url_note) <= 200),
  add column shuttle text not null default '' check (char_length(shuttle) <= 200),
  add column extras text not null default '' check (char_length(extras) <= 3000);
