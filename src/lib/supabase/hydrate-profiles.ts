import type { SupabaseClient } from '@supabase/supabase-js';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createServiceRoleClient } from '@/lib/supabase/server';
import type {
  Profile,
  TicketActivity,
  TicketComment,
  TicketWithRelations,
} from '@/types/database';

type AssigneeProfileSummary = Pick<
  Profile,
  'id' | 'full_name' | 'email' | 'role' | 'team_specialty'
>;

export interface AssignmentActivityRow {
  ticket_id: string;
  new_value: string | null;
  metadata: Record<string, unknown> | null;
}

const UNASSIGNED_LABELS = new Set(['belum ditugaskan', 'unassigned', 'belum di-assign', '-']);

function isValidAssigneeName(value: string | null | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return !UNASSIGNED_LABELS.has(trimmed.toLowerCase());
}

/**
 * Resolves assignee display names from `ticket_activities` rows (already ordered newest-first)
 * for tickets whose `assignee` relation was filtered out by legacy RLS policies.
 */
export function resolveAssigneeNamesFromActivities(
  tickets: Array<Pick<TicketWithRelations, 'id' | 'assignee_id' | 'assignee'>>,
  activities: AssignmentActivityRow[]
): Map<string, string> {
  const byTicket = new Map<string, AssignmentActivityRow[]>();
  for (const act of activities) {
    const list = byTicket.get(act.ticket_id);
    if (list) {
      list.push(act);
    } else {
      byTicket.set(act.ticket_id, [act]);
    }
  }

  const resolved = new Map<string, string>();
  for (const ticket of tickets) {
    if (!ticket.assignee_id || ticket.assignee?.full_name) continue;
    const rows = byTicket.get(ticket.id) ?? [];

    const exactMatch = rows.find((row) => {
      const metaAssigneeId =
        row.metadata && typeof row.metadata.assignee_id === 'string'
          ? row.metadata.assignee_id
          : null;
      return metaAssigneeId === ticket.assignee_id && isValidAssigneeName(row.new_value);
    });

    if (exactMatch?.new_value) {
      resolved.set(ticket.id, exactMatch.new_value.trim());
      continue;
    }

    const latestValid = rows.find((row) => isValidAssigneeName(row.new_value));
    if (latestValid?.new_value) {
      resolved.set(ticket.id, latestValid.new_value.trim());
    }
  }

  return resolved;
}

async function fetchProfilesMapViaServiceRole(
  profileIds: string[]
): Promise<Map<string, AssigneeProfileSummary>> {
  const result = new Map<string, AssigneeProfileSummary>();
  if (profileIds.length === 0 || !isServiceRoleConfigured()) {
    return result;
  }

  try {
    const adminClient = createServiceRoleClient();
    const { data } = await adminClient
      .from('profiles')
      .select('id, full_name, email, role, team_specialty')
      .in('id', profileIds);

    for (const row of (data as AssigneeProfileSummary[] | null) ?? []) {
      result.set(row.id, row);
    }
  } catch {
    // Fallback gracefully to activity-based resolution if service role fails.
  }

  return result;
}

/**
 * Ensures `ticket.assignee` is populated when `ticket.assignee_id` is present,
 * even if the database has not yet applied migration 0005 for requester RLS.
 */
export async function hydrateTicketAssignees(
  supabase: SupabaseClient,
  tickets: TicketWithRelations[]
): Promise<TicketWithRelations[]> {
  const missingTickets = tickets.filter((t) => Boolean(t.assignee_id) && !t.assignee);
  if (missingTickets.length === 0) {
    return tickets;
  }

  const missingAssigneeIds = Array.from(
    new Set(
      missingTickets
        .map((t) => t.assignee_id)
        .filter((id): id is string => Boolean(id))
    )
  );

  const profilesMap = await fetchProfilesMapViaServiceRole(missingAssigneeIds);

  let hydrated = tickets.map((t) => {
    if (!t.assignee_id || t.assignee) return t;
    const found = profilesMap.get(t.assignee_id);
    if (!found) return t;
    return { ...t, assignee: found };
  });

  const stillMissing = hydrated.filter((t) => Boolean(t.assignee_id) && !t.assignee);
  if (stillMissing.length === 0) {
    return hydrated;
  }

  const { data: assignActivities } = await supabase
    .from('ticket_activities')
    .select('ticket_id, new_value, metadata')
    .in(
      'ticket_id',
      stillMissing.map((t) => t.id)
    )
    .eq('action', 'assigned')
    .order('created_at', { ascending: false });

  const resolvedNames = resolveAssigneeNamesFromActivities(
    stillMissing,
    (assignActivities as AssignmentActivityRow[] | null) ?? []
  );

  if (resolvedNames.size === 0) {
    return hydrated;
  }

  hydrated = hydrated.map((t) => {
    if (!t.assignee_id || t.assignee) return t;
    const name = resolvedNames.get(t.id);
    if (!name) return t;
    return {
      ...t,
      assignee: {
        id: t.assignee_id,
        full_name: name,
        email: '',
        role: 'technician',
        team_specialty: null,
      },
    };
  });

  return hydrated;
}

/**
 * Hydrates missing assignee, comment authors, and activity actors on the ticket detail page
 * when legacy RLS policies hide staff profiles from requesters.
 */
export async function hydrateTicketDetailProfiles(
  supabase: SupabaseClient,
  ticket: TicketWithRelations,
  comments: TicketComment[],
  activities: TicketActivity[]
): Promise<{
  ticket: TicketWithRelations;
  comments: TicketComment[];
  activities: TicketActivity[];
}> {
  const missingIds = new Set<string>();
  if (ticket.assignee_id && !ticket.assignee) {
    missingIds.add(ticket.assignee_id);
  }
  for (const c of comments) {
    if (c.author_id && !c.author) {
      missingIds.add(c.author_id);
    }
  }
  for (const a of activities) {
    if (a.actor_id && !a.actor) {
      missingIds.add(a.actor_id);
    }
  }

  if (missingIds.size === 0) {
    return { ticket, comments, activities };
  }

  const profilesMap = await fetchProfilesMapViaServiceRole(Array.from(missingIds));

  let nextTicket = ticket;
  if (ticket.assignee_id && !ticket.assignee) {
    const found = profilesMap.get(ticket.assignee_id);
    if (found) {
      nextTicket = { ...ticket, assignee: found };
    } else {
      const [hydratedTicket] = await hydrateTicketAssignees(supabase, [ticket]);
      if (hydratedTicket) {
        nextTicket = hydratedTicket;
      }
    }
  }

  const nextComments = comments.map((c) => {
    if (c.author || !c.author_id) return c;
    const found = profilesMap.get(c.author_id);
    return found ? { ...c, author: found } : c;
  });

  const nextActivities = activities.map((a) => {
    if (a.actor || !a.actor_id) return a;
    const found = profilesMap.get(a.actor_id);
    if (!found) return a;
    return {
      ...a,
      actor: {
        id: found.id,
        full_name: found.full_name,
        role: found.role,
      },
    };
  });

  return {
    ticket: nextTicket,
    comments: nextComments,
    activities: nextActivities,
  };
}
