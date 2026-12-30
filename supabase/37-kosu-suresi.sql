-- Koşunun süresi (isteğe bağlı). Pace km ile süreden hesaplanır, ayrıca saklanmaz.
alter table public.runs add column seconds integer check (seconds between 60 and 360000);
