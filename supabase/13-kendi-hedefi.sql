-- Koşucu haftalık ve aylık hedefini kendisi belirler
create policy g_own on public.goals for all to authenticated
  using (user_id = auth.uid() and public.is_active()) with check (user_id = auth.uid() and public.is_active());

-- Üye başına haftalık ve aylık toplam km. Kişinin yetkisiyle çalışır: yetkisi olmayan yalnızca kendi toplamını görür.
create function public.km_totals(p_week date, p_month date) returns table(user_id uuid, week numeric, month numeric)
language sql stable set search_path = '' as $$
  select r.user_id, coalesce(sum(r.km) filter (where r.day >= p_week and r.day < p_week + 7), 0),
    coalesce(sum(r.km) filter (where r.day >= p_month and r.day < p_month + interval '1 month'), 0)
  from public.runs r where r.day >= least(p_week, p_month) group by r.user_id
$$;
revoke execute on function public.km_totals(date, date) from public, anon, authenticated;
grant execute on function public.km_totals(date, date) to authenticated;
