-- ============================================================================
-- 0001_initial_schema.sql
-- Sistem Tiket Troubleshooting Aplikasi & Hardware (Internal IT Helpdesk)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. ENUM TYPES
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('requester', 'technician', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE team_specialty AS ENUM ('application', 'hardware', 'both');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE ticket_type AS ENUM ('application', 'hardware');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE ticket_priority AS ENUM ('low', 'medium', 'high', 'critical');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE ticket_status AS ENUM ('open', 'in_progress', 'pending_user', 'resolved', 'closed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. MASTER DATA TABLES
CREATE TABLE IF NOT EXISTS departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  code TEXT,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hardware_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  building_floor TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ticket_subcategories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_type ticket_type NOT NULL,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (ticket_type, name)
);

-- 3. PROFILES (TERHUBUNG KE auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role user_role NOT NULL DEFAULT 'requester',
  team_specialty team_specialty, -- wajib diisi jika role = 'technician'
  department_id UUID REFERENCES departments(id),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. KONFIGURASI SLA & SISTEM
CREATE TABLE IF NOT EXISTS sla_policies (
  priority ticket_priority PRIMARY KEY,
  first_response_minutes INTEGER NOT NULL CHECK (first_response_minutes > 0),
  resolution_minutes INTEGER NOT NULL CHECK (resolution_minutes > 0),
  warning_threshold_percent INTEGER NOT NULL DEFAULT 75 CHECK (warning_threshold_percent BETWEEN 10 AND 99),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Counter harian untuk nomor tiket TKT-YYYYMMDD-XXXX secara atomik
CREATE TABLE IF NOT EXISTS ticket_daily_counters (
  counter_date DATE PRIMARY KEY,
  last_seq INTEGER NOT NULL DEFAULT 0
);

-- 5. TICKETS
CREATE TABLE IF NOT EXISTS tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number TEXT NOT NULL UNIQUE, -- TKT-YYYYMMDD-XXXX
  title TEXT NOT NULL CHECK (char_length(title) <= 150),
  description TEXT NOT NULL,
  ticket_type ticket_type NOT NULL,
  subcategory_id UUID NOT NULL REFERENCES ticket_subcategories(id),
  priority ticket_priority NOT NULL DEFAULT 'medium',
  status ticket_status NOT NULL DEFAULT 'open',

  requester_id UUID NOT NULL REFERENCES profiles(id),
  assignee_id UUID REFERENCES profiles(id),

  -- Field Khusus Aplikasi
  application_id UUID REFERENCES applications(id),
  app_module TEXT,
  app_environment TEXT,
  error_message TEXT,

  -- Field Khusus Hardware
  hardware_type_id UUID REFERENCES hardware_types(id),
  location_id UUID REFERENCES locations(id),
  asset_code TEXT,

  -- SLA & Lifecycle Tracking
  sla_response_due_at TIMESTAMPTZ NOT NULL,
  sla_resolution_due_at TIMESTAMPTZ NOT NULL,
  first_responded_at TIMESTAMPTZ,
  sla_paused_at TIMESTAMPTZ,
  sla_paused_seconds INTEGER NOT NULL DEFAULT 0,
  sla_response_breached BOOLEAN NOT NULL DEFAULT false,
  sla_resolution_breached BOOLEAN NOT NULL DEFAULT false,
  sla_warning_notified BOOLEAN NOT NULL DEFAULT false,
  sla_breach_notified BOOLEAN NOT NULL DEFAULT false,

  resolution_summary TEXT,
  resolved_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  reopen_count INTEGER NOT NULL DEFAULT 0,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. KOMENTAR & INTERNAL NOTES
CREATE TABLE IF NOT EXISTS ticket_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES profiles(id),
  body TEXT NOT NULL,
  is_internal BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. ACTIVITY / AUDIT LOG
CREATE TABLE IF NOT EXISTS ticket_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES profiles(id), -- NULL jika aksi sistem (auto-close)
  action TEXT NOT NULL, -- 'created', 'status_changed', 'assigned', 'priority_changed', 'transferred', 'reopened', 'auto_closed', 'sla_paused', 'sla_resumed'
  old_value TEXT,
  new_value TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. CANNED RESPONSES
CREATE TABLE IF NOT EXISTS canned_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  ticket_type ticket_type, -- NULL berarti berlaku umum
  is_global BOOLEAN NOT NULL DEFAULT false,
  created_by UUID NOT NULL REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. IN-APP NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  ticket_id UUID REFERENCES tickets(id) ON DELETE CASCADE,
  type TEXT NOT NULL, -- 'ticket_created', 'assigned', 'comment', 'status_changed', 'sla_warning', 'sla_breach'
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. INDEXES PENTING
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_type_status ON tickets(ticket_type, status);
CREATE INDEX IF NOT EXISTS idx_tickets_requester ON tickets(requester_id);
CREATE INDEX IF NOT EXISTS idx_tickets_assignee ON tickets(assignee_id);
CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON tickets(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tickets_sla_due ON tickets(sla_resolution_due_at) WHERE status IN ('open', 'in_progress');
CREATE INDEX IF NOT EXISTS idx_comments_ticket ON ticket_comments(ticket_id, created_at);
CREATE INDEX IF NOT EXISTS idx_activities_ticket ON ticket_activities(ticket_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, is_read, created_at DESC);

-- ============================================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================================

-- A. Generic updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_tickets_updated_at ON tickets;
CREATE TRIGGER trg_tickets_updated_at
  BEFORE UPDATE ON tickets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_canned_responses_updated_at ON canned_responses;
CREATE TRIGGER trg_canned_responses_updated_at
  BEFORE UPDATE ON canned_responses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_sla_policies_updated_at ON sla_policies;
CREATE TRIGGER trg_sla_policies_updated_at
  BEFORE UPDATE ON sla_policies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_system_settings_updated_at ON system_settings;
CREATE TRIGGER trg_system_settings_updated_at
  BEFORE UPDATE ON system_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- B. Trigger handle_new_user (selalu memaksa role = 'requester')
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_dept_id UUID;
BEGIN
  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(NEW.email, '@', 1)
  );

  BEGIN
    v_dept_id := NULLIF(NEW.raw_user_meta_data ->> 'department_id', '')::UUID;
  EXCEPTION WHEN invalid_text_representation THEN
    v_dept_id := NULL;
  END;

  INSERT INTO public.profiles (id, full_name, email, role, department_id)
  VALUES (NEW.id, v_full_name, NEW.email, 'requester', v_dept_id)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- C. Generator nomor tiket otomatis (TKT-YYYYMMDD-XXXX) & default SLA due dates
CREATE OR REPLACE FUNCTION public.before_insert_ticket()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today DATE := (now() AT TIME ZONE 'Asia/Jakarta')::DATE;
  v_seq INTEGER;
  v_policy sla_policies%ROWTYPE;
BEGIN
  IF NEW.ticket_number IS NULL OR TRIM(NEW.ticket_number) = '' THEN
    INSERT INTO public.ticket_daily_counters (counter_date, last_seq)
    VALUES (v_today, 1)
    ON CONFLICT (counter_date)
    DO UPDATE SET last_seq = public.ticket_daily_counters.last_seq + 1
    RETURNING last_seq INTO v_seq;

    NEW.ticket_number := 'TKT-' || to_char(v_today, 'YYYYMMDD') || '-' || lpad(v_seq::TEXT, 4, '0');
  END IF;

  SELECT * INTO v_policy
  FROM public.sla_policies
  WHERE priority = NEW.priority;

  IF NOT FOUND THEN
    v_policy.first_response_minutes := 120;
    v_policy.resolution_minutes := 1440;
  END IF;

  IF NEW.sla_response_due_at IS NULL THEN
    NEW.sla_response_due_at := COALESCE(NEW.created_at, now()) + make_interval(mins => v_policy.first_response_minutes);
  END IF;

  IF NEW.sla_resolution_due_at IS NULL THEN
    NEW.sla_resolution_due_at := COALESCE(NEW.created_at, now()) + make_interval(mins => v_policy.resolution_minutes);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_before_insert_ticket ON tickets;
CREATE TRIGGER trg_before_insert_ticket
  BEFORE INSERT ON tickets
  FOR EACH ROW EXECUTE FUNCTION public.before_insert_ticket();

-- D. Trigger notifikasi & log otomatis saat tiket baru dibuat
CREATE OR REPLACE FUNCTION public.after_insert_ticket()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_requester_name TEXT;
BEGIN
  SELECT full_name INTO v_requester_name FROM public.profiles WHERE id = NEW.requester_id;

  INSERT INTO public.ticket_activities (ticket_id, actor_id, action, new_value, metadata)
  VALUES (
    NEW.id,
    NEW.requester_id,
    'created',
    NEW.status::TEXT,
    jsonb_build_object(
      'ticket_type', NEW.ticket_type,
      'priority', NEW.priority
    )
  );

  -- Notifikasi ke semua Admin aktif dan Teknisi aktif yang spesialisasinya cocok
  INSERT INTO public.notifications (user_id, ticket_id, type, title, message)
  SELECT
    p.id,
    NEW.id,
    'ticket_created',
    'Tiket Baru: ' || NEW.ticket_number,
    COALESCE(v_requester_name, 'Karyawan') || ' melaporkan kendala ' ||
      CASE WHEN NEW.ticket_type = 'application' THEN 'Aplikasi' ELSE 'Hardware' END ||
      ': "' || NEW.title || '"'
  FROM public.profiles p
  WHERE p.is_active = true
    AND p.id <> NEW.requester_id
    AND (
      p.role = 'admin'
      OR (
        p.role = 'technician'
        AND (
          p.team_specialty = 'both'
          OR p.team_specialty::TEXT = NEW.ticket_type::TEXT
        )
      )
    );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_after_insert_ticket ON tickets;
CREATE TRIGGER trg_after_insert_ticket
  AFTER INSERT ON tickets
  FOR EACH ROW EXECUTE FUNCTION public.after_insert_ticket();

-- E. Trigger komentar baru:
--    1) First Response SLA otomatis saat teknisi/admin mengirim komentar publik pertama
--    2) Auto-resume dari pending_user -> in_progress saat Requester membalas
--    3) Kirim notifikasi ke lawan bicara untuk komentar publik
CREATE OR REPLACE FUNCTION public.after_insert_comment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ticket tickets%ROWTYPE;
  v_author profiles%ROWTYPE;
  v_pause_seconds INTEGER;
  v_now TIMESTAMPTZ := now();
BEGIN
  SELECT * INTO v_ticket FROM public.tickets WHERE id = NEW.ticket_id;
  SELECT * INTO v_author FROM public.profiles WHERE id = NEW.author_id;

  IF NEW.is_internal THEN
    RETURN NEW;
  END IF;

  -- 1. Catat first_responded_at jika belum ada dan pengirim adalah technician/admin
  IF v_ticket.first_responded_at IS NULL AND v_author.role IN ('technician', 'admin') THEN
    UPDATE public.tickets
    SET
      first_responded_at = v_now,
      sla_response_breached = (v_now > v_ticket.sla_response_due_at)
    WHERE id = v_ticket.id;
  END IF;

  -- 2. Jika tiket sedang pending_user dan Requester membalas -> resume SLA & kembali in_progress
  IF v_ticket.status = 'pending_user' AND NEW.author_id = v_ticket.requester_id THEN
    v_pause_seconds := COALESCE(EXTRACT(EPOCH FROM (v_now - v_ticket.sla_paused_at))::INTEGER, 0);
    IF v_pause_seconds < 0 THEN
      v_pause_seconds := 0;
    END IF;

    UPDATE public.tickets
    SET
      status = 'in_progress',
      sla_paused_at = NULL,
      sla_paused_seconds = sla_paused_seconds + v_pause_seconds,
      sla_resolution_due_at = sla_resolution_due_at + make_interval(secs => v_pause_seconds)
    WHERE id = v_ticket.id;

    INSERT INTO public.ticket_activities (ticket_id, actor_id, action, old_value, new_value, metadata)
    VALUES (
      v_ticket.id,
      NEW.author_id,
      'status_changed',
      'pending_user',
      'in_progress',
      jsonb_build_object('reason', 'Requester membalas komentar', 'resumed_seconds', v_pause_seconds)
    );
  END IF;

  -- 3. Notifikasi komentar publik ke pihak lawan bicara
  IF NEW.author_id = v_ticket.requester_id THEN
    IF v_ticket.assignee_id IS NOT NULL AND v_ticket.assignee_id <> NEW.author_id THEN
      INSERT INTO public.notifications (user_id, ticket_id, type, title, message)
      VALUES (
        v_ticket.assignee_id,
        v_ticket.id,
        'comment',
        'Balasan Baru pada ' || v_ticket.ticket_number,
        v_author.full_name || ' membalas tiket "' || v_ticket.title || '"'
      );
    ELSE
      INSERT INTO public.notifications (user_id, ticket_id, type, title, message)
      SELECT
        p.id,
        v_ticket.id,
        'comment',
        'Balasan Baru pada ' || v_ticket.ticket_number,
        v_author.full_name || ' membalas tiket "' || v_ticket.title || '"'
      FROM public.profiles p
      WHERE p.role = 'admin' AND p.is_active = true AND p.id <> NEW.author_id;
    END IF;
  ELSE
    -- Pengirim adalah Teknisi/Admin -> notifikasi ke Requester
    IF v_ticket.requester_id <> NEW.author_id THEN
      INSERT INTO public.notifications (user_id, ticket_id, type, title, message)
      VALUES (
        v_ticket.requester_id,
        v_ticket.id,
        'comment',
        'Tanggapan IT pada ' || v_ticket.ticket_number,
        v_author.full_name || ' mengirim balasan pada tiket "' || v_ticket.title || '"'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_after_insert_comment ON ticket_comments;
CREATE TRIGGER trg_after_insert_comment
  AFTER INSERT ON ticket_comments
  FOR EACH ROW EXECUTE FUNCTION public.after_insert_comment();

-- ============================================================================
-- RPC FUNCTIONS (ATOMIC & PRIVILEGE-SAFE)
-- ============================================================================

-- 1. Self-Claim tiket secara atomik (mencegah race condition)
CREATE OR REPLACE FUNCTION public.claim_ticket(p_ticket_id UUID)
RETURNS public.tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_actor profiles%ROWTYPE;
  v_ticket tickets%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.';
  END IF;

  SELECT * INTO v_actor FROM public.profiles WHERE id = v_uid AND is_active = true;
  IF NOT FOUND OR v_actor.role NOT IN ('technician', 'admin') THEN
    RAISE EXCEPTION 'Hanya Teknisi atau Admin aktif yang dapat mengambil tiket.';
  END IF;

  UPDATE public.tickets
  SET
    assignee_id = v_uid,
    status = 'in_progress'
  WHERE id = p_ticket_id
    AND status = 'open'
    AND assignee_id IS NULL
  RETURNING * INTO v_ticket;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tiket sudah diambil teknisi lain atau tidak lagi berstatus Open.';
  END IF;

  INSERT INTO public.ticket_activities (ticket_id, actor_id, action, old_value, new_value, metadata)
  VALUES (
    v_ticket.id,
    v_uid,
    'assigned',
    'Unassigned',
    v_actor.full_name,
    jsonb_build_object('mode', 'self_claim', 'assignee_id', v_uid)
  );

  INSERT INTO public.ticket_activities (ticket_id, actor_id, action, old_value, new_value)
  VALUES (v_ticket.id, v_uid, 'status_changed', 'open', 'in_progress');

  IF v_ticket.requester_id <> v_uid THEN
    INSERT INTO public.notifications (user_id, ticket_id, type, title, message)
    VALUES (
      v_ticket.requester_id,
      v_ticket.id,
      'assigned',
      'Tiket ' || v_ticket.ticket_number || ' Mulai Ditangani',
      'Teknisi ' || v_actor.full_name || ' telah mengambil dan mulai mengerjakan tiket Anda.'
    );
  END IF;

  RETURN v_ticket;
END;
$$;

-- 2. Requester / Admin konfirmasi tiket Resolved -> Closed
CREATE OR REPLACE FUNCTION public.requester_confirm_close(p_ticket_id UUID)
RETURNS public.tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_actor profiles%ROWTYPE;
  v_ticket tickets%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.';
  END IF;

  SELECT * INTO v_actor FROM public.profiles WHERE id = v_uid AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Akun tidak aktif.';
  END IF;

  SELECT * INTO v_ticket FROM public.tickets WHERE id = p_ticket_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tiket tidak ditemukan.';
  END IF;

  IF v_ticket.status <> 'resolved' THEN
    RAISE EXCEPTION 'Hanya tiket berstatus Resolved yang dapat dikonfirmasi selesai.';
  END IF;

  IF v_actor.role <> 'admin' AND v_ticket.requester_id <> v_uid THEN
    RAISE EXCEPTION 'Anda tidak memiliki izin menutup tiket ini.';
  END IF;

  UPDATE public.tickets
  SET
    status = 'closed',
    closed_at = now()
  WHERE id = p_ticket_id
  RETURNING * INTO v_ticket;

  INSERT INTO public.ticket_activities (ticket_id, actor_id, action, old_value, new_value)
  VALUES (v_ticket.id, v_uid, 'status_changed', 'resolved', 'closed');

  IF v_ticket.assignee_id IS NOT NULL AND v_ticket.assignee_id <> v_uid THEN
    INSERT INTO public.notifications (user_id, ticket_id, type, title, message)
    VALUES (
      v_ticket.assignee_id,
      v_ticket.id,
      'status_changed',
      'Tiket ' || v_ticket.ticket_number || ' Ditutup',
      v_actor.full_name || ' mengonfirmasi penyelesaian tiket "' || v_ticket.title || '".'
    );
  END IF;

  IF v_ticket.requester_id <> v_uid THEN
    INSERT INTO public.notifications (user_id, ticket_id, type, title, message)
    VALUES (
      v_ticket.requester_id,
      v_ticket.id,
      'status_changed',
      'Tiket ' || v_ticket.ticket_number || ' Ditutup',
      'Tiket Anda telah ditutup oleh ' || v_actor.full_name || '.'
    );
  END IF;

  RETURN v_ticket;
END;
$$;

-- 3. Requester / Admin reopen tiket Resolved -> In Progress (wajib alasan)
CREATE OR REPLACE FUNCTION public.requester_reopen_ticket(p_ticket_id UUID, p_reason TEXT)
RETURNS public.tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_actor profiles%ROWTYPE;
  v_ticket tickets%ROWTYPE;
  v_clean_reason TEXT := TRIM(COALESCE(p_reason, ''));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.';
  END IF;

  IF char_length(v_clean_reason) < 5 THEN
    RAISE EXCEPTION 'Alasan membuka kembali tiket minimal 5 karakter.';
  END IF;

  SELECT * INTO v_actor FROM public.profiles WHERE id = v_uid AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Akun tidak aktif.';
  END IF;

  SELECT * INTO v_ticket FROM public.tickets WHERE id = p_ticket_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tiket tidak ditemukan.';
  END IF;

  IF v_ticket.status <> 'resolved' THEN
    RAISE EXCEPTION 'Hanya tiket berstatus Resolved yang dapat dibuka kembali.';
  END IF;

  IF v_actor.role <> 'admin' AND v_ticket.requester_id <> v_uid THEN
    RAISE EXCEPTION 'Anda tidak memiliki izin membuka kembali tiket ini.';
  END IF;

  UPDATE public.tickets
  SET
    status = 'in_progress',
    resolved_at = NULL,
    reopen_count = reopen_count + 1
  WHERE id = p_ticket_id
  RETURNING * INTO v_ticket;

  INSERT INTO public.ticket_comments (ticket_id, author_id, body, is_internal)
  VALUES (v_ticket.id, v_uid, '[Tiket Dibuka Kembali] ' || v_clean_reason, false);

  INSERT INTO public.ticket_activities (ticket_id, actor_id, action, old_value, new_value, metadata)
  VALUES (
    v_ticket.id,
    v_uid,
    'reopened',
    'resolved',
    'in_progress',
    jsonb_build_object('reason', v_clean_reason, 'reopen_count', v_ticket.reopen_count)
  );

  IF v_ticket.assignee_id IS NOT NULL AND v_ticket.assignee_id <> v_uid THEN
    INSERT INTO public.notifications (user_id, ticket_id, type, title, message)
    VALUES (
      v_ticket.assignee_id,
      v_ticket.id,
      'status_changed',
      'Tiket ' || v_ticket.ticket_number || ' Dibuka Kembali',
      v_actor.full_name || ' membuka kembali tiket: "' || left(v_clean_reason, 120) || '"'
    );
  END IF;

  RETURN v_ticket;
END;
$$;

-- 4. Helper RPC untuk mengirim notifikasi dari Server Action (dengan validasi aktor aktif)
CREATE OR REPLACE FUNCTION public.create_notification(
  p_user_id UUID,
  p_ticket_id UUID,
  p_type TEXT,
  p_title TEXT,
  p_message TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_role user_role;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.';
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = v_uid AND is_active = true;
  IF v_role NOT IN ('technician', 'admin') THEN
    RAISE EXCEPTION 'Tidak memiliki izin membuat notifikasi.';
  END IF;

  IF p_user_id IS NULL OR p_user_id = v_uid THEN
    RETURN;
  END IF;

  INSERT INTO public.notifications (user_id, ticket_id, type, title, message)
  VALUES (p_user_id, p_ticket_id, p_type, p_title, p_message);
END;
$$;

-- ============================================================================
-- SCHEDULED JOBS FUNCTIONS (pg_cron / fallback API route)
-- ============================================================================

-- 1. Cek SLA Warning & SLA Breach untuk tiket aktif
CREATE OR REPLACE FUNCTION public.check_sla_status()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ticket RECORD;
  v_now TIMESTAMPTZ := now();
  v_total_seconds NUMERIC;
  v_elapsed_seconds NUMERIC;
  v_percent_used NUMERIC;
  v_warning_count INTEGER := 0;
  v_breach_count INTEGER := 0;
BEGIN
  FOR v_ticket IN
    SELECT
      t.*,
      sp.warning_threshold_percent
    FROM public.tickets t
    LEFT JOIN public.sla_policies sp ON sp.priority = t.priority
    WHERE t.status IN ('open', 'in_progress')
      AND t.sla_paused_at IS NULL
  LOOP
    -- Cek First Response Breach
    IF v_ticket.first_responded_at IS NULL
       AND v_now > v_ticket.sla_response_due_at
       AND NOT v_ticket.sla_response_breached THEN
      UPDATE public.tickets
      SET sla_response_breached = true
      WHERE id = v_ticket.id;
    END IF;

    -- Cek Resolution Breach
    IF v_now > v_ticket.sla_resolution_due_at THEN
      IF NOT v_ticket.sla_resolution_breached OR NOT v_ticket.sla_breach_notified THEN
        UPDATE public.tickets
        SET
          sla_resolution_breached = true,
          sla_breach_notified = true
        WHERE id = v_ticket.id;

        INSERT INTO public.notifications (user_id, ticket_id, type, title, message)
        SELECT
          p.id,
          v_ticket.id,
          'sla_breach',
          'SLA Breach: ' || v_ticket.ticket_number,
          'Tiket "' || v_ticket.title || '" telah melewati batas waktu SLA penyelesaian.'
        FROM public.profiles p
        WHERE p.is_active = true
          AND (p.role = 'admin' OR p.id = v_ticket.assignee_id);

        v_breach_count := v_breach_count + 1;
      END IF;
    ELSE
      -- Cek SLA Warning Threshold
      v_total_seconds := EXTRACT(EPOCH FROM (v_ticket.sla_resolution_due_at - v_ticket.created_at)) - COALESCE(v_ticket.sla_paused_seconds, 0);
      v_elapsed_seconds := EXTRACT(EPOCH FROM (v_now - v_ticket.created_at)) - COALESCE(v_ticket.sla_paused_seconds, 0);

      IF v_total_seconds > 0 THEN
        v_percent_used := (v_elapsed_seconds / v_total_seconds) * 100;
        IF v_percent_used >= COALESCE(v_ticket.warning_threshold_percent, 75)
           AND NOT v_ticket.sla_warning_notified THEN
          UPDATE public.tickets
          SET sla_warning_notified = true
          WHERE id = v_ticket.id;

          INSERT INTO public.notifications (user_id, ticket_id, type, title, message)
          SELECT
            p.id,
            v_ticket.id,
            'sla_warning',
            'Peringatan SLA: ' || v_ticket.ticket_number,
            'Tiket "' || v_ticket.title || '" mendekati batas waktu SLA (' || round(v_percent_used) || '% waktu terpakai).'
          FROM public.profiles p
          WHERE p.is_active = true
            AND (p.role = 'admin' OR p.id = v_ticket.assignee_id);

          v_warning_count := v_warning_count + 1;
        END IF;
      END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'checked_at', v_now,
    'warnings_sent', v_warning_count,
    'breaches_notified', v_breach_count
  );
END;
$$;

-- 2. Auto-Close tiket berstatus Resolved setelah X hari (default 3 hari)
CREATE OR REPLACE FUNCTION public.auto_close_resolved_tickets()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days INTEGER := 3;
  v_now TIMESTAMPTZ := now();
  v_ticket RECORD;
  v_closed_count INTEGER := 0;
BEGIN
  BEGIN
    SELECT COALESCE(NULLIF(TRIM(value), '')::INTEGER, 3)
    INTO v_days
    FROM public.system_settings
    WHERE key = 'auto_close_days';
  EXCEPTION WHEN OTHERS THEN
    v_days := 3;
  END;

  IF v_days IS NULL OR v_days < 1 THEN
    v_days := 3;
  END IF;

  FOR v_ticket IN
    SELECT *
    FROM public.tickets
    WHERE status = 'resolved'
      AND resolved_at IS NOT NULL
      AND v_now >= resolved_at + make_interval(days => v_days)
  LOOP
    UPDATE public.tickets
    SET
      status = 'closed',
      closed_at = v_now
    WHERE id = v_ticket.id;

    INSERT INTO public.ticket_activities (ticket_id, actor_id, action, old_value, new_value, metadata)
    VALUES (
      v_ticket.id,
      NULL,
      'auto_closed',
      'resolved',
      'closed',
      jsonb_build_object('auto_close_days', v_days)
    );

    INSERT INTO public.notifications (user_id, ticket_id, type, title, message)
    VALUES (
      v_ticket.requester_id,
      v_ticket.id,
      'status_changed',
      'Tiket ' || v_ticket.ticket_number || ' Ditutup Otomatis',
      'Tiket "' || v_ticket.title || '" ditutup otomatis karena tidak ada respons selama ' || v_days || ' hari sejak diselesaikan.'
    );

    v_closed_count := v_closed_count + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'executed_at', v_now,
    'auto_close_days', v_days,
    'closed_count', v_closed_count
  );
END;
$$;
