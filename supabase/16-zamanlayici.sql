-- 3-zamanlayici.sql yerine: hatırlatmaları da kontrol eder
select cron.schedule('duyuru-bildirimleri', '* * * * *', $$
  select net.http_post(
    url := 'https://hwnwatijpseefgxpejmn.supabase.co/functions/v1/notify',
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select cron_secret from public.push_config)),
    timeout_milliseconds := 30000)
  where exists (select 1 from public.announcements where notified_at is null and publish_at <= now())
     or exists (select 1 from public.profiles where status = 'pending' and admin_notified_at is null)
     or exists (select 1 from public.profiles where status = 'active' and welcome_due)
     or exists (select 1 from public.registrations where staff_due or user_due)
     or exists (select 1 from public.due_reminders());
$$);
