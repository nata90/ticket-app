-- ============================================================================
-- 0004_pg_cron.sql
-- Jadwal berkala Supabase pg_cron (PRD Bagian 6.5)
-- Catatan: Pastikan ekstensi pg_cron sudah diaktifkan di Dashboard Supabase
--          (Database -> Extensions -> pg_cron) sebelum menjalankan file ini.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Jalankan check_sla_status() setiap 10 menit
SELECT cron.schedule(
  'it-helpdesk-check-sla-status',
  '*/10 * * * *',
  $$SELECT public.check_sla_status();$$
);

-- Jalankan auto_close_resolved_tickets() setiap 15 menit
SELECT cron.schedule(
  'it-helpdesk-auto-close-resolved',
  '*/15 * * * *',
  $$SELECT public.auto_close_resolved_tickets();$$
);
