import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PlusCircle } from 'lucide-react';
import { TicketListClient } from '@/components/tickets/ticket-list-client';
import { Button } from '@/components/ui/button';
import { hydrateTicketAssignees } from '@/lib/supabase/hydrate-profiles';
import { createClient, getCurrentUserProfile } from '@/lib/supabase/server';
import type { TicketWithRelations } from '@/types/database';

export const metadata: Metadata = {
  title: 'Daftar Tiket',
};

const PAGE_SIZE = 20;

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    q?: string;
    status?: string;
    priority?: string;
    type?: string;
    page?: string;
  }>;
}) {
  const profile = await getCurrentUserProfile();
  if (!profile) redirect('/login');

  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);

  // Tentukan tab & default tab berdasarkan role dan spesialisasi tim (PRD Bagian 4.4)
  let tabs: Array<{ value: string; label: string }> = [{ value: 'mine', label: 'Tiket Saya' }];
  let defaultTab = 'mine';

  if (profile.role === 'technician') {
    const queueLabel =
      profile.team_specialty === 'application'
        ? 'Antrean Tim Aplikasi'
        : profile.team_specialty === 'hardware'
          ? 'Antrean Tim Hardware'
          : 'Antrean Semua Tim';

    tabs = [
      { value: 'queue', label: queueLabel },
      { value: 'assigned', label: 'Ditugaskan ke Saya' },
      { value: 'all', label: 'Semua Tiket' },
      { value: 'mine', label: 'Tiket Saya' },
    ];
    defaultTab = 'queue';
  } else if (profile.role === 'admin') {
    tabs = [
      { value: 'all', label: 'Semua Tiket' },
      { value: 'unassigned', label: 'Belum Di-assign' },
      { value: 'app_queue', label: 'Antrean Aplikasi' },
      { value: 'hw_queue', label: 'Antrean Hardware' },
      { value: 'mine', label: 'Tiket Saya' },
    ];
    defaultTab = 'all';
  }

  const activeTab = tabs.some((t) => t.value === params.tab) ? (params.tab as string) : defaultTab;

  const supabase = await createClient();

  let query = supabase
    .from('tickets')
    .select(
      `
      *,
      requester:profiles!tickets_requester_id_fkey(id, full_name, email, role, department_id),
      assignee:profiles!tickets_assignee_id_fkey(id, full_name, email, role, team_specialty),
      subcategory:ticket_subcategories(id, name, ticket_type),
      application:applications(id, name, code),
      hardware_type:hardware_types(id, name),
      location:locations(id, name, building_floor)
    `,
      { count: 'exact' }
    );

  // Filter tab
  if (activeTab === 'mine') {
    query = query.eq('requester_id', profile.id);
  } else if (activeTab === 'assigned') {
    query = query.eq('assignee_id', profile.id);
  } else if (activeTab === 'queue') {
    query = query.eq('status', 'open').is('assignee_id', null);
    if (profile.team_specialty === 'application' || profile.team_specialty === 'hardware') {
      query = query.eq('ticket_type', profile.team_specialty);
    }
  } else if (activeTab === 'unassigned') {
    query = query.eq('status', 'open').is('assignee_id', null);
  } else if (activeTab === 'app_queue') {
    query = query.eq('ticket_type', 'application').eq('status', 'open').is('assignee_id', null);
  } else if (activeTab === 'hw_queue') {
    query = query.eq('ticket_type', 'hardware').eq('status', 'open').is('assignee_id', null);
  }

  // Filter tambahan
  if (params.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }
  if (params.priority && params.priority !== 'all') {
    query = query.eq('priority', params.priority);
  }
  if (params.type && params.type !== 'all') {
    query = query.eq('ticket_type', params.type);
  }
  if (params.q && params.q.trim().length > 0) {
    const clean = params.q.trim().replaceAll(',', ' ');
    query = query.or(`ticket_number.ilike.%${clean}%,title.ilike.%${clean}%`);
  }

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const [{ data: ticketsRaw, count }, { data: slaPolicies }] = await Promise.all([
    query.order('created_at', { ascending: false }).range(from, to),
    supabase.from('sla_policies').select('priority, warning_threshold_percent'),
  ]);

  const tickets = await hydrateTicketAssignees(
    supabase,
    (ticketsRaw as TicketWithRelations[] | null) ?? []
  );

  const warningThresholds: Record<string, number> = {};
  for (const p of slaPolicies ?? []) {
    warningThresholds[p.priority] = p.warning_threshold_percent;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Daftar Tiket</h1>
          <p className="text-sm text-muted-foreground">
            Kelola, pantau SLA, dan tindak lanjuti tiket troubleshooting Aplikasi &amp; Hardware.
          </p>
        </div>
        <Button asChild>
          <Link href="/tickets/new">
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            Buat Tiket Baru
          </Link>
        </Button>
      </div>

      <TicketListClient
        profile={profile}
        tickets={tickets}
        totalCount={count ?? 0}
        page={page}
        pageSize={PAGE_SIZE}
        activeTab={activeTab}
        tabs={tabs}
        warningThresholds={warningThresholds}
      />
    </div>
  );
}
