import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import {
  TicketDetailClient,
  type TechnicianOption,
} from '@/components/tickets/ticket-detail-client';
import { hydrateTicketDetailProfiles } from '@/lib/supabase/hydrate-profiles';
import { createClient, getCurrentUserProfile } from '@/lib/supabase/server';
import type {
  CannedResponse,
  TicketActivity,
  TicketComment,
  TicketSubcategory,
  TicketWithRelations,
} from '@/types/database';

export const metadata: Metadata = {
  title: 'Detail Tiket',
};

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentUserProfile();
  if (!profile) redirect('/login');

  const supabase = await createClient();

  const { data: ticket } = await supabase
    .from('tickets')
    .select(
      `
      *,
      requester:profiles!tickets_requester_id_fkey(
        id, full_name, email, role, department_id,
        department:departments(id, name)
      ),
      assignee:profiles!tickets_assignee_id_fkey(id, full_name, email, role, team_specialty),
      subcategory:ticket_subcategories(id, name, ticket_type),
      application:applications(id, name, code),
      hardware_type:hardware_types(id, name),
      location:locations(id, name, building_floor)
    `
    )
    .eq('id', id)
    .single();

  if (!ticket) {
    notFound();
  }

  const isStaff = profile.role === 'technician' || profile.role === 'admin';

  // Fetch comments (RLS juga memblokir is_internal untuk requester; filter ekstra di server sebagai defense-in-depth)
  let commentsQuery = supabase
    .from('ticket_comments')
    .select('*, author:profiles!ticket_comments_author_id_fkey(id, full_name, email, role, team_specialty)')
    .eq('ticket_id', id)
    .order('created_at', { ascending: true });

  if (!isStaff) {
    commentsQuery = commentsQuery.eq('is_internal', false);
  }

  const [
    { data: comments },
    { data: activities },
    { data: slaPolicy },
    { data: autoCloseSetting },
  ] = await Promise.all([
    commentsQuery,
    supabase
      .from('ticket_activities')
      .select('*, actor:profiles!ticket_activities_actor_id_fkey(id, full_name, role)')
      .eq('ticket_id', id)
      .order('created_at', { ascending: true }),
    supabase
      .from('sla_policies')
      .select('warning_threshold_percent')
      .eq('priority', ticket.priority)
      .single(),
    supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'auto_close_days')
      .single(),
  ]);

  let cannedResponses: CannedResponse[] = [];
  let technicians: TechnicianOption[] = [];
  let subcategories: TicketSubcategory[] = [];

  if (isStaff) {
    const [
      { data: cannedData },
      { data: techProfiles },
      { data: activeTickets },
      { data: subcatData },
    ] = await Promise.all([
      supabase.from('canned_responses').select('*').order('title', { ascending: true }),
      supabase
        .from('profiles')
        .select('id, full_name, role, team_specialty')
        .in('role', ['technician', 'admin'])
        .eq('is_active', true)
        .order('full_name', { ascending: true }),
      supabase
        .from('tickets')
        .select('assignee_id')
        .in('status', ['open', 'in_progress', 'pending_user'])
        .not('assignee_id', 'is', null),
      supabase.from('ticket_subcategories').select('*').eq('is_active', true).order('name'),
    ]);

    cannedResponses = (cannedData as CannedResponse[] | null) ?? [];
    subcategories = (subcatData as TicketSubcategory[] | null) ?? [];

    const countByTech = new Map<string, number>();
    for (const row of activeTickets ?? []) {
      if (row.assignee_id) {
        countByTech.set(row.assignee_id, (countByTech.get(row.assignee_id) ?? 0) + 1);
      }
    }

    technicians = (techProfiles ?? []).map((p) => ({
      id: p.id,
      full_name: p.full_name,
      role: p.role as 'technician' | 'admin',
      team_specialty: p.team_specialty,
      activeTicketCount: countByTech.get(p.id) ?? 0,
    }));
  }

  const hydratedDetail = await hydrateTicketDetailProfiles(
    supabase,
    ticket as TicketWithRelations,
    (comments as TicketComment[] | null) ?? [],
    (activities as TicketActivity[] | null) ?? []
  );

  return (
    <TicketDetailClient
      profile={profile}
      ticket={hydratedDetail.ticket}
      comments={hydratedDetail.comments}
      activities={hydratedDetail.activities}
      cannedResponses={cannedResponses}
      technicians={technicians}
      subcategories={subcategories}
      warningThresholdPercent={slaPolicy?.warning_threshold_percent ?? 75}
      autoCloseDays={Number.parseInt(autoCloseSetting?.value ?? '3', 10) || 3}
    />
  );
}
