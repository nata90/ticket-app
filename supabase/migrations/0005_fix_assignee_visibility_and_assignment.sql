-- ============================================================================
-- 0005_fix_assignee_visibility_and_assignment.sql
-- 1) Izinkan Requester melihat profil Teknisi/Admin (agar nama teknisi yang
--    ditugaskan muncul di Daftar Tiket, Dashboard, Detail Tiket, Komentar,
--    dan Activity Log).
-- 2) Izinkan Teknisi aktif melakukan re-assign / triage tiket sesuai PRD 2.2.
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
