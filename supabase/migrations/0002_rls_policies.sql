-- ============================================================================
-- 0002_rls_policies.sql
-- Kebijakan Row Level Security (RLS) ketat sesuai PRD Bagian 6.4
-- ============================================================================

-- Helper functions SECURITY DEFINER untuk menghindari rekursi RLS pada profiles
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT is_active FROM public.profiles WHERE id = auth.uid()), false);
$$;

-- Aktifkan RLS di seluruh tabel
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE hardware_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE sla_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_daily_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE canned_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
CREATE OR REPLACE FUNCTION public.can_requester_view_profile(target_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_active_user() AND (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = target_id
        AND p.role IN ('technician', 'admin')
    )
    OR EXISTS (
      SELECT 1 FROM public.tickets t
      WHERE t.requester_id = auth.uid()
        AND t.assignee_id = target_id
    )
    OR EXISTS (
      SELECT 1
      FROM public.ticket_comments c
      JOIN public.tickets t ON t.id = c.ticket_id
      WHERE t.requester_id = auth.uid()
        AND c.is_internal = false
        AND c.author_id = target_id
    )
    OR EXISTS (
      SELECT 1
      FROM public.ticket_activities a
      JOIN public.tickets t ON t.id = a.ticket_id
      WHERE t.requester_id = auth.uid()
        AND a.action <> 'internal_note'
        AND a.actor_id = target_id
    )
  );
$$;

DROP POLICY IF EXISTS profiles_select_policy ON profiles;
CREATE POLICY profiles_select_policy ON profiles
  FOR SELECT
  USING (
    auth.uid() = id
    OR public.current_user_role() IN ('technician', 'admin')
    OR public.can_requester_view_profile(id)
  );

DROP POLICY IF EXISTS profiles_update_self_policy ON profiles;
CREATE POLICY profiles_update_self_policy ON profiles
  FOR UPDATE
  USING (auth.uid() = id AND public.is_active_user())
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND team_specialty IS NOT DISTINCT FROM (SELECT p.team_specialty FROM public.profiles p WHERE p.id = auth.uid())
    AND is_active = (SELECT p.is_active FROM public.profiles p WHERE p.id = auth.uid())
  );

DROP POLICY IF EXISTS profiles_update_admin_policy ON profiles;
CREATE POLICY profiles_update_admin_policy ON profiles
  FOR UPDATE
  USING (public.current_user_role() = 'admin' AND public.is_active_user())
  WITH CHECK (public.current_user_role() = 'admin' AND public.is_active_user());

-- ============================================================================
-- 2. TICKETS
-- ============================================================================
DROP POLICY IF EXISTS tickets_select_policy ON tickets;
CREATE POLICY tickets_select_policy ON tickets
  FOR SELECT
  USING (
    public.is_active_user()
    AND (
      requester_id = auth.uid()
      OR public.current_user_role() IN ('technician', 'admin')
    )
  );

DROP POLICY IF EXISTS tickets_insert_policy ON tickets;
CREATE POLICY tickets_insert_policy ON tickets
  FOR INSERT
  WITH CHECK (
    public.is_active_user()
    AND requester_id = auth.uid()
  );

DROP POLICY IF EXISTS tickets_update_admin_policy ON tickets;
CREATE POLICY tickets_update_admin_policy ON tickets
  FOR UPDATE
  USING (public.current_user_role() = 'admin' AND public.is_active_user())
  WITH CHECK (public.current_user_role() = 'admin' AND public.is_active_user());

DROP POLICY IF EXISTS tickets_update_technician_policy ON tickets;
CREATE POLICY tickets_update_technician_policy ON tickets
  FOR UPDATE
  USING (
    public.current_user_role() = 'technician'
    AND public.is_active_user()
  )
  WITH CHECK (
    public.current_user_role() = 'technician'
    AND public.is_active_user()
  );

-- ============================================================================
-- 3. TICKET_COMMENTS (Internal Notes diblokir ketat untuk Requester)
-- ============================================================================
DROP POLICY IF EXISTS comments_select_policy ON ticket_comments;
CREATE POLICY comments_select_policy ON ticket_comments
  FOR SELECT
  USING (
    public.is_active_user()
    AND (
      public.current_user_role() IN ('technician', 'admin')
      OR (
        is_internal = false
        AND EXISTS (
          SELECT 1 FROM public.tickets t
          WHERE t.id = ticket_comments.ticket_id
            AND t.requester_id = auth.uid()
        )
      )
    )
  );

DROP POLICY IF EXISTS comments_insert_policy ON ticket_comments;
CREATE POLICY comments_insert_policy ON ticket_comments
  FOR INSERT
  WITH CHECK (
    public.is_active_user()
    AND author_id = auth.uid()
    AND (
      public.current_user_role() IN ('technician', 'admin')
      OR (
        is_internal = false
        AND EXISTS (
          SELECT 1 FROM public.tickets t
          WHERE t.id = ticket_comments.ticket_id
            AND t.requester_id = auth.uid()
        )
      )
    )
  );

-- ============================================================================
-- 4. TICKET_ACTIVITIES (Audit Log)
-- ============================================================================
DROP POLICY IF EXISTS activities_select_policy ON ticket_activities;
CREATE POLICY activities_select_policy ON ticket_activities
  FOR SELECT
  USING (
    public.is_active_user()
    AND (
      public.current_user_role() IN ('technician', 'admin')
      OR (
        action <> 'internal_note'
        AND EXISTS (
          SELECT 1 FROM public.tickets t
          WHERE t.id = ticket_activities.ticket_id
            AND t.requester_id = auth.uid()
        )
      )
    )
  );

DROP POLICY IF EXISTS activities_insert_policy ON ticket_activities;
CREATE POLICY activities_insert_policy ON ticket_activities
  FOR INSERT
  WITH CHECK (
    public.is_active_user()
    AND public.current_user_role() IN ('technician', 'admin')
  );

-- ============================================================================
-- 5. CANNED RESPONSES (Hanya Technician & Admin)
-- ============================================================================
DROP POLICY IF EXISTS canned_select_policy ON canned_responses;
CREATE POLICY canned_select_policy ON canned_responses
  FOR SELECT
  USING (
    public.is_active_user()
    AND public.current_user_role() IN ('technician', 'admin')
    AND (is_global = true OR created_by = auth.uid() OR public.current_user_role() = 'admin')
  );

DROP POLICY IF EXISTS canned_insert_policy ON canned_responses;
CREATE POLICY canned_insert_policy ON canned_responses
  FOR INSERT
  WITH CHECK (
    public.is_active_user()
    AND created_by = auth.uid()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'technician' AND is_global = false)
    )
  );

DROP POLICY IF EXISTS canned_update_policy ON canned_responses;
CREATE POLICY canned_update_policy ON canned_responses
  FOR UPDATE
  USING (
    public.is_active_user()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'technician' AND created_by = auth.uid() AND is_global = false)
    )
  )
  WITH CHECK (
    public.is_active_user()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'technician' AND created_by = auth.uid() AND is_global = false)
    )
  );

DROP POLICY IF EXISTS canned_delete_policy ON canned_responses;
CREATE POLICY canned_delete_policy ON canned_responses
  FOR DELETE
  USING (
    public.is_active_user()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'technician' AND created_by = auth.uid() AND is_global = false)
    )
  );

-- ============================================================================
-- 6. NOTIFICATIONS
-- ============================================================================
DROP POLICY IF EXISTS notifications_select_policy ON notifications;
CREATE POLICY notifications_select_policy ON notifications
  FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS notifications_update_policy ON notifications;
CREATE POLICY notifications_update_policy ON notifications
  FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- 7. MASTER DATA, SLA POLICIES, SYSTEM SETTINGS
-- ============================================================================

-- Departments: readable oleh anon & authenticated (dibutuhkan pada form /register)
DROP POLICY IF EXISTS departments_select_policy ON departments;
CREATE POLICY departments_select_policy ON departments
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS departments_admin_write_policy ON departments;
CREATE POLICY departments_admin_write_policy ON departments
  FOR ALL
  USING (public.current_user_role() = 'admin' AND public.is_active_user())
  WITH CHECK (public.current_user_role() = 'admin' AND public.is_active_user());

-- Applications
DROP POLICY IF EXISTS applications_select_policy ON applications;
CREATE POLICY applications_select_policy ON applications
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS applications_admin_write_policy ON applications;
CREATE POLICY applications_admin_write_policy ON applications
  FOR ALL
  USING (public.current_user_role() = 'admin' AND public.is_active_user())
  WITH CHECK (public.current_user_role() = 'admin' AND public.is_active_user());

-- Hardware Types
DROP POLICY IF EXISTS hardware_types_select_policy ON hardware_types;
CREATE POLICY hardware_types_select_policy ON hardware_types
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS hardware_types_admin_write_policy ON hardware_types;
CREATE POLICY hardware_types_admin_write_policy ON hardware_types
  FOR ALL
  USING (public.current_user_role() = 'admin' AND public.is_active_user())
  WITH CHECK (public.current_user_role() = 'admin' AND public.is_active_user());

-- Locations
DROP POLICY IF EXISTS locations_select_policy ON locations;
CREATE POLICY locations_select_policy ON locations
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS locations_admin_write_policy ON locations;
CREATE POLICY locations_admin_write_policy ON locations
  FOR ALL
  USING (public.current_user_role() = 'admin' AND public.is_active_user())
  WITH CHECK (public.current_user_role() = 'admin' AND public.is_active_user());

-- Ticket Subcategories
DROP POLICY IF EXISTS subcategories_select_policy ON ticket_subcategories;
CREATE POLICY subcategories_select_policy ON ticket_subcategories
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS subcategories_admin_write_policy ON ticket_subcategories;
CREATE POLICY subcategories_admin_write_policy ON ticket_subcategories
  FOR ALL
  USING (public.current_user_role() = 'admin' AND public.is_active_user())
  WITH CHECK (public.current_user_role() = 'admin' AND public.is_active_user());

-- SLA Policies
DROP POLICY IF EXISTS sla_policies_select_policy ON sla_policies;
CREATE POLICY sla_policies_select_policy ON sla_policies
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS sla_policies_admin_write_policy ON sla_policies;
CREATE POLICY sla_policies_admin_write_policy ON sla_policies
  FOR ALL
  USING (public.current_user_role() = 'admin' AND public.is_active_user())
  WITH CHECK (public.current_user_role() = 'admin' AND public.is_active_user());

-- System Settings
DROP POLICY IF EXISTS system_settings_select_policy ON system_settings;
CREATE POLICY system_settings_select_policy ON system_settings
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS system_settings_admin_write_policy ON system_settings;
CREATE POLICY system_settings_admin_write_policy ON system_settings
  FOR ALL
  USING (public.current_user_role() = 'admin' AND public.is_active_user())
  WITH CHECK (public.current_user_role() = 'admin' AND public.is_active_user());
