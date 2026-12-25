-- Programın grupları: {"type":"tempo","items":["6K, 5:15 pace",…]} veya {"type":"kulvar","items":["1. kulvarın programı",…]}
alter table public.sessions add column plan jsonb
  check (plan is null or coalesce(plan->>'type' in ('tempo','kulvar') and jsonb_typeof(plan->'items') = 'array' and length(plan::text) <= 12000, false));
