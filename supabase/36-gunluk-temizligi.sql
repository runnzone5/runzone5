
-- Teknik günlük (her dakikalık bildirim kontrolünün notu) 2 gün tutulur; yoksa ayda ~150 MB büyür.
select cron.schedule('gunluk-temizligi', '30 0 * * *', $$delete from cron.job_run_details where start_time < now() - interval '2 days'$$);
