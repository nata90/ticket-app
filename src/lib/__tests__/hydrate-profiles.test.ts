import { describe, expect, it } from 'vitest';
import {
  resolveAssigneeNamesFromActivities,
  type AssignmentActivityRow,
} from '@/lib/supabase/hydrate-profiles';

describe('resolveAssigneeNamesFromActivities', () => {
  it('resolves exact assignee name matching metadata.assignee_id', () => {
    const tickets = [
      { id: 't-1', assignee_id: 'tech-2', assignee: null },
    ];
    const activities: AssignmentActivityRow[] = [
      {
        ticket_id: 't-1',
        new_value: 'Budi Santoso',
        metadata: { assignee_id: 'tech-2' },
      },
      {
        ticket_id: 't-1',
        new_value: 'Andi Wijaya',
        metadata: { assignee_id: 'tech-1' },
      },
    ];

    const resolved = resolveAssigneeNamesFromActivities(tickets, activities);
    expect(resolved.get('t-1')).toBe('Budi Santoso');
  });

  it('skips unassigned labels and falls back to latest valid assignee name', () => {
    const tickets = [
      { id: 't-2', assignee_id: 'tech-9', assignee: null },
    ];
    const activities: AssignmentActivityRow[] = [
      {
        ticket_id: 't-2',
        new_value: 'Belum Ditugaskan',
        metadata: { assignee_id: null },
      },
      {
        ticket_id: 't-2',
        new_value: 'Siti Rahma',
        metadata: null,
      },
    ];

    const resolved = resolveAssigneeNamesFromActivities(tickets, activities);
    expect(resolved.get('t-2')).toBe('Siti Rahma');
  });

  it('ignores tickets that already have assignee or have no assignee_id', () => {
    const tickets = [
      {
        id: 't-3',
        assignee_id: 'tech-1',
        assignee: {
          id: 'tech-1',
          full_name: 'Existing Name',
          email: 'tech1@example.com',
          role: 'technician' as const,
          team_specialty: 'application' as const,
        },
      },
      { id: 't-4', assignee_id: null, assignee: null },
    ];
    const activities: AssignmentActivityRow[] = [
      { ticket_id: 't-3', new_value: 'Other Name', metadata: { assignee_id: 'tech-1' } },
      { ticket_id: 't-4', new_value: 'Ghost Name', metadata: { assignee_id: 'tech-2' } },
    ];

    const resolved = resolveAssigneeNamesFromActivities(tickets, activities);
    expect(resolved.size).toBe(0);
  });
});
