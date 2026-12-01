import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Inbox,
  PlusCircle,
  ShieldAlert,
  Ticket as TicketIcon,
  Timer,
  TrendingUp,
} from 'lucide-react';
import {
  AdminDashboardCharts,
  type TrendPoint,
} from '@/components/dashboard/admin-dashboard-charts';
import {
  PriorityBadge,
  SlaBadge,
  StatusBadge,
  TicketTypeBadge,
} from '@/components/tickets/ticket-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ResponsiveTableWrapper,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { computeResolutionSla } from '@/lib/sla';
import { hydrateTicketAssignees } from '@/lib/supabase/hydrate-profiles';
import { createClient, getCurrentUserProfile } from '@/lib/supabase/server';
import {
  cn,
  formatDurationMinutes,
  formatRelativeTimeId,
  TEAM_SPECIALTY_LABELS,
  USER_ROLE_LABELS,
} from '@/lib/utils';
import type { Profile, TicketWithRelations } from '@/types/database';

export const metadata: Metadata = {
  title: 'Dashboard',
};

type RangeOption = '7d' | '30d' | '90d' | 'all';

const RANGE_OPTIONS: Array<{ value: RangeOption; label: string; days: number | null }> = [
  { value: '7d', label: '7 Hari', days: 7 },
  { value: '30d', label: '30 Hari', days: 30 },
  { value: '90d', label: '90 Hari', days: 90 },
  { value: 'all', label: 'Semua', days: null },
];

function calcEffectiveResolutionMinutes(ticket: TicketWithRelations): number | null {
  if (!ticket.resolved_at) return null;
  const createdMs = new Date(ticket.created_at).getTime();
  const resolvedMs = new Date(ticket.resolved_at).getTime();
  const pausedMs = (ticket.sla_paused_seconds ?? 0) * 1000;
  return Math.max(1, (resolvedMs - createdMs - pausedMs) / 60_000);
}

function calcFirstResponseMinutes(ticket: TicketWithRelations): number | null {
  if (!ticket.first_responded_at) return null;
  const createdMs = new Date(ticket.created_at).getTime();
  const respondedMs = new Date(ticket.first_responded_at).getTime();
  return Math.max(1, (respondedMs - createdMs) / 60_000);
}

function buildTrendData(tickets: TicketWithRelations[], days: number | null): TrendPoint[] {
  const bucketCount = days === 7 ? 7 : days === 30 ? 10 : 12;
  const now = new Date();
  const spanDays = days ?? 90;
  const stepDays = Math.max(1, Math.ceil(spanDays / bucketCount));

  const buckets: Array<{ startMs: number; endMs: number; label: string; masuk: number; selesai: number }> = [];
  const fmt = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', timeZone: 'Asia/Jakarta' });

  for (let i = bucketCount - 1; i >= 0; i--) {
    const end = new Date(now.getTime() - i * stepDays * 86_400_000);
    const start = new Date(end.getTime() - stepDays * 86_400_000);
    buckets.push({
      startMs: start.getTime(),
      endMs: end.getTime(),
      label: fmt.format(end),
      masuk: 0,
      selesai: 0,
    });
  }

  for (const t of tickets) {
    const createdMs = new Date(t.created_at).getTime();
    const resolvedMs = t.resolved_at ? new Date(t.resolved_at).getTime() : null;
    for (const b of buckets) {
      if (createdMs > b.startMs && createdMs <= b.endMs) b.masuk += 1;
      if (resolvedMs && resolvedMs > b.startMs && resolvedMs <= b.endMs) b.selesai += 1;
    }
  }

  return buckets.map(({ label, masuk, selesai }) => ({ label, masuk, selesai }));
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; error?: string }>;
}) {
  const profile = await getCurrentUserProfile();
  if (!profile) redirect('/login');

  const params = await searchParams;
  const forbiddenNotice = params.error === 'forbidden';
  const range: RangeOption = RANGE_OPTIONS.some((r) => r.value === params.range)
    ? (params.range as RangeOption)
    : '30d';
  const selectedRange = RANGE_OPTIONS.find((r) => r.value === range) ?? RANGE_OPTIONS[1];

  const supabase = await createClient();

  const { data: slaPolicies } = await supabase
    .from('sla_policies')
    .select('priority, warning_threshold_percent');
  const warningMap: Record<string, number> = {};
  for (const p of slaPolicies ?? []) {
    warningMap[p.priority] = p.warning_threshold_percent;
  }

  // =========================================================================
  // 1. REQUESTER DASHBOARD
  // =========================================================================
  if (profile.role === 'requester') {
    const { data: myTicketsRaw } = await supabase
      .from('tickets')
      .select(
        `
        *,
        assignee:profiles!tickets_assignee_id_fkey(id, full_name, email, role, team_specialty),
        subcategory:ticket_subcategories(id, name, ticket_type),
        application:applications(id, name, code),
        hardware_type:hardware_types(id, name)
      `
      )
      .eq('requester_id', profile.id)
      .order('created_at', { ascending: false });

    const myTickets = await hydrateTicketAssignees(
      supabase,
      (myTicketsRaw as TicketWithRelations[] | null) ?? []
    );
    const openCount = myTickets.filter((t) => t.status === 'open').length;
    const inProgressCount = myTickets.filter((t) => t.status === 'in_progress').length;
    const pendingCount = myTickets.filter((t) => t.status === 'pending_user').length;
    const resolvedCount = myTickets.filter((t) => t.status === 'resolved').length;
    const activeTickets = myTickets.filter((t) => t.status !== 'closed').slice(0, 8);

    return (
      <div className="space-y-6">
        {forbiddenNotice && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Anda tidak memiliki hak akses ke halaman tersebut.
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Halo, {profile.full_name}
            </h1>
            <p className="text-sm text-muted-foreground">
              Pantau progres laporan kendala Aplikasi dan Hardware Anda di sini.
            </p>
          </div>
          <Button asChild size="lg">
            <Link href="/tickets/new">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              Buat Tiket Baru
            </Link>
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Open (Menunggu)</p>
                <p className="mt-1 text-2xl font-bold">{openCount}</p>
              </div>
              <Inbox className="h-8 w-8 text-sky-500/80" aria-hidden="true" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Sedang Dikerjakan</p>
                <p className="mt-1 text-2xl font-bold">{inProgressCount}</p>
              </div>
              <Clock className="h-8 w-8 text-primary/80" aria-hidden="true" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Butuh Respons Anda</p>
                <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                  {pendingCount}
                </p>
              </div>
              <AlertTriangle className="h-8 w-8 text-amber-500/80" aria-hidden="true" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Resolved (Perlu Konfirmasi)
                </p>
                <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {resolvedCount}
                </p>
              </div>
              <CheckCircle2 className="h-8 w-8 text-emerald-500/80" aria-hidden="true" />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Tiket Aktif Terbaru Anda</CardTitle>
              <CardDescription>
                Klik tiket untuk melihat balasan tim IT atau mengonfirmasi penyelesaian.
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/tickets">
                Lihat Semua
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {activeTickets.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-8 text-center space-y-2">
                <p className="text-sm font-medium">Tidak ada tiket aktif saat ini.</p>
                <p className="text-xs text-muted-foreground">
                  Mengalami kendala pada aplikasi kantor atau perangkat kerja?
                </p>
                <Button size="sm" asChild className="mt-1">
                  <Link href="/tickets/new">Buat Tiket Baru</Link>
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {activeTickets.map((t) => (
                  <Link
                    key={t.id}
                    href={`/tickets/${t.id}`}
                    className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-secondary/40 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {t.ticket_number}
                        </span>
                        <TicketTypeBadge type={t.ticket_type} />
                        <StatusBadge status={t.status} />
                      </div>
                      <p className="font-medium text-sm truncate">{t.title}</p>
                      <p className="text-xs text-muted-foreground">
                        Teknisi:{' '}
                        {t.assignee?.full_name ??
                          (t.assignee_id ? 'Tim IT (Ditugaskan)' : 'Menunggu penugasan')}{' '}
                        · {formatRelativeTimeId(t.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <PriorityBadge priority={t.priority} />
                      <SlaBadge
                        ticket={t}
                        warningThresholdPercent={warningMap[t.priority] ?? 75}
                      />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // =========================================================================
  // 2. TECHNICIAN DASHBOARD
  // =========================================================================
  if (profile.role === 'technician') {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [{ data: myAssignedRaw }, { data: queueRaw }, { count: resolvedThisMonth }] =
      await Promise.all([
        supabase
          .from('tickets')
          .select(
            `
            *,
            requester:profiles!tickets_requester_id_fkey(id, full_name, email, role, department_id),
            subcategory:ticket_subcategories(id, name, ticket_type)
          `
          )
          .eq('assignee_id', profile.id)
          .in('status', ['open', 'in_progress', 'pending_user'])
          .order('sla_resolution_due_at', { ascending: true }),
        supabase
          .from('tickets')
          .select('id, ticket_type')
          .eq('status', 'open')
          .is('assignee_id', null),
        supabase
          .from('tickets')
          .select('*', { count: 'exact', head: true })
          .eq('assignee_id', profile.id)
          .in('status', ['resolved', 'closed'])
          .gte('resolved_at', startOfMonth.toISOString()),
      ]);

    const myAssigned = (myAssignedRaw as TicketWithRelations[] | null) ?? [];
    const matchingQueueCount = (queueRaw ?? []).filter((q) => {
      if (!profile.team_specialty || profile.team_specialty === 'both') return true;
      return q.ticket_type === profile.team_specialty;
    }).length;

    const atRiskTickets = myAssigned.filter((t) => {
      const s = computeResolutionSla(t, warningMap[t.priority] ?? 75);
      return s.state === 'warning' || s.state === 'breached';
    });

    return (
      <div className="space-y-6">
        {forbiddenNotice && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Halaman administrasi hanya dapat diakses oleh Admin / IT Manager.
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Dashboard Teknisi</h1>
            <p className="text-sm text-muted-foreground">
              Spesialisasi:{' '}
              <strong>
                {profile.team_specialty
                  ? TEAM_SPECIALTY_LABELS[profile.team_specialty]
                  : 'Semua Tim'}
              </strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <Link href="/tickets?tab=queue">
                <Inbox className="h-4 w-4" aria-hidden="true" />
                Antrean Tim ({matchingQueueCount})
              </Link>
            </Button>
            <Button asChild>
              <Link href="/tickets?tab=assigned">Lihat Tiket Saya</Link>
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Tiket Aktif Saya</p>
                <p className="mt-1 text-2xl font-bold">{myAssigned.length}</p>
              </div>
              <TicketIcon className="h-8 w-8 text-primary/80" aria-hidden="true" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Antrean Belum Di-assign
                </p>
                <p className="mt-1 text-2xl font-bold text-sky-600 dark:text-sky-400">
                  {matchingQueueCount}
                </p>
              </div>
              <Inbox className="h-8 w-8 text-sky-500/80" aria-hidden="true" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Mendekati / Breach SLA
                </p>
                <p className="mt-1 text-2xl font-bold text-destructive">
                  {atRiskTickets.length}
                </p>
              </div>
              <ShieldAlert className="h-8 w-8 text-destructive/80" aria-hidden="true" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Selesai Bulan Ini</p>
                <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {resolvedThisMonth ?? 0}
                </p>
              </div>
              <CheckCircle2 className="h-8 w-8 text-emerald-500/80" aria-hidden="true" />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Prioritas Penanganan Anda</CardTitle>
              <CardDescription>
                Diurutkan berdasarkan batas waktu SLA penyelesaian terdekat.
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/tickets?tab=assigned">
                Semua Tiket Saya
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {myAssigned.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-8 text-center space-y-2">
                <p className="text-sm font-medium">Tidak ada tiket aktif yang ditugaskan.</p>
                <Button size="sm" asChild>
                  <Link href="/tickets?tab=queue">Ambil Tiket dari Antrean Tim</Link>
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {myAssigned.slice(0, 10).map((t) => (
                  <Link
                    key={t.id}
                    href={`/tickets/${t.id}`}
                    className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-secondary/40 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {t.ticket_number}
                        </span>
                        <TicketTypeBadge type={t.ticket_type} />
                        <StatusBadge status={t.status} />
                      </div>
                      <p className="font-medium text-sm truncate">{t.title}</p>
                      <p className="text-xs text-muted-foreground">
                        Pelapor: {t.requester?.full_name ?? '-'} · {t.subcategory?.name ?? '-'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <PriorityBadge priority={t.priority} />
                      <SlaBadge
                        ticket={t}
                        warningThresholdPercent={warningMap[t.priority] ?? 75}
                      />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // =========================================================================
  // 3. ADMIN / IT MANAGER KPI DASHBOARD (PRD Bagian 4.8)
  // =========================================================================
  const cutoffIso = selectedRange.days
    ? new Date(Date.now() - selectedRange.days * 86_400_000).toISOString()
    : null;

  let periodTicketsQuery = supabase
    .from('tickets')
    .select(
      `
      *,
      requester:profiles!tickets_requester_id_fkey(id, full_name, email, role, department_id),
      assignee:profiles!tickets_assignee_id_fkey(id, full_name, email, role, team_specialty)
    `
    )
    .order('created_at', { ascending: false });

  if (cutoffIso) {
    periodTicketsQuery = periodTicketsQuery.gte('created_at', cutoffIso);
  }

  const [{ data: periodTicketsRaw }, { data: allActiveRaw }, { data: staffProfilesRaw }] =
    await Promise.all([
      periodTicketsQuery,
      supabase
        .from('tickets')
        .select(
          `
          *,
          requester:profiles!tickets_requester_id_fkey(id, full_name, email, role, department_id),
          assignee:profiles!tickets_assignee_id_fkey(id, full_name, email, role, team_specialty)
        `
        )
        .in('status', ['open', 'in_progress', 'pending_user'])
        .order('sla_resolution_due_at', { ascending: true }),
      supabase
        .from('profiles')
        .select('*')
        .in('role', ['technician', 'admin'])
        .eq('is_active', true)
        .order('full_name'),
    ]);

  const periodTickets = (periodTicketsRaw as TicketWithRelations[] | null) ?? [];
  const allActive = (allActiveRaw as TicketWithRelations[] | null) ?? [];
  const staffProfiles = (staffProfilesRaw as Profile[] | null) ?? [];

  // KPI Aggregations
  const totalTickets = periodTickets.length;
  const activeCount = allActive.length;

  const resolvedTickets = periodTickets.filter(
    (t) => t.status === 'resolved' || t.status === 'closed'
  );
  const slaCompliantCount = resolvedTickets.filter((t) => {
    const sla = computeResolutionSla(t, warningMap[t.priority] ?? 75);
    return !sla.isBreached;
  }).length;
  const slaComplianceRate =
    resolvedTickets.length > 0
      ? Math.round((slaCompliantCount / resolvedTickets.length) * 100)
      : null;

  const mttrSamples = resolvedTickets
    .map(calcEffectiveResolutionMinutes)
    .filter((n): n is number => n !== null);
  const avgMttrMinutes =
    mttrSamples.length > 0
      ? mttrSamples.reduce((a, b) => a + b, 0) / mttrSamples.length
      : null;

  const frtSamples = periodTickets
    .map(calcFirstResponseMinutes)
    .filter((n): n is number => n !== null);
  const avgFrtMinutes =
    frtSamples.length > 0
      ? frtSamples.reduce((a, b) => a + b, 0) / frtSamples.length
      : null;

  // Chart Datasets
  const categoryData = [
    {
      name: 'Aplikasi',
      value: periodTickets.filter((t) => t.ticket_type === 'application').length,
      color: '#6366f1',
    },
    {
      name: 'Hardware',
      value: periodTickets.filter((t) => t.ticket_type === 'hardware').length,
      color: '#0ea5e9',
    },
  ];

  const statusData = [
    { name: 'Open', count: periodTickets.filter((t) => t.status === 'open').length, color: '#0ea5e9' },
    {
      name: 'In Progress',
      count: periodTickets.filter((t) => t.status === 'in_progress').length,
      color: '#2563eb',
    },
    {
      name: 'Pending',
      count: periodTickets.filter((t) => t.status === 'pending_user').length,
      color: '#f59e0b',
    },
    {
      name: 'Resolved',
      count: periodTickets.filter((t) => t.status === 'resolved').length,
      color: '#10b981',
    },
    {
      name: 'Closed',
      count: periodTickets.filter((t) => t.status === 'closed').length,
      color: '#64748b',
    },
  ];

  const priorityData = [
    {
      name: 'Critical',
      count: periodTickets.filter((t) => t.priority === 'critical').length,
      color: '#dc2626',
    },
    {
      name: 'High',
      count: periodTickets.filter((t) => t.priority === 'high').length,
      color: '#f59e0b',
    },
    {
      name: 'Medium',
      count: periodTickets.filter((t) => t.priority === 'medium').length,
      color: '#0ea5e9',
    },
    {
      name: 'Low',
      count: periodTickets.filter((t) => t.priority === 'low').length,
      color: '#94a3b8',
    },
  ];

  const trendData = buildTrendData(periodTickets, selectedRange.days);

  // Technician Workload & Performance Table
  const workloadRows = staffProfiles.map((tech) => {
    const activeAssigned = allActive.filter((t) => t.assignee_id === tech.id).length;
    const donePeriod = resolvedTickets.filter((t) => t.assignee_id === tech.id);
    const techMttrSamples = donePeriod
      .map(calcEffectiveResolutionMinutes)
      .filter((n): n is number => n !== null);
    const techMttr =
      techMttrSamples.length > 0
        ? techMttrSamples.reduce((a, b) => a + b, 0) / techMttrSamples.length
        : null;
    const techCompliant = donePeriod.filter(
      (t) => !computeResolutionSla(t, warningMap[t.priority] ?? 75).isBreached
    ).length;
    const techSlaRate =
      donePeriod.length > 0 ? Math.round((techCompliant / donePeriod.length) * 100) : null;

    return {
      tech,
      activeAssigned,
      doneCount: donePeriod.length,
      avgMttr: techMttr,
      slaRate: techSlaRate,
    };
  });

  // Daftar Tiket Kritis / Mendekati Breach
  const criticalOrRiskTickets = allActive
    .filter((t) => {
      const sla = computeResolutionSla(t, warningMap[t.priority] ?? 75);
      return t.priority === 'critical' || sla.state === 'breached' || sla.state === 'warning';
    })
    .slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Header + Filter Periode */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard KPI &amp; Analitik IT</h1>
          <p className="text-sm text-muted-foreground">
            Ringkasan performa SLA, MTTR, distribusi Aplikasi vs Hardware, dan beban kerja tim.
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-secondary p-1 text-xs self-start">
          {RANGE_OPTIONS.map((opt) => (
            <Link
              key={opt.value}
              href={`/dashboard?range=${opt.value}`}
              className={cn(
                'rounded-md px-3 py-1.5 font-medium transition-colors',
                range === opt.value
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {opt.label}
            </Link>
          ))}
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              Total Tiket ({selectedRange.label})
              <TicketIcon className="h-4 w-4 text-primary" aria-hidden="true" />
            </p>
            <p className="text-2xl font-bold">{totalTickets}</p>
            <p className="text-[11px] text-muted-foreground">
              {resolvedTickets.length} selesai pada periode ini
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              Tiket Aktif Saat Ini
              <Inbox className="h-4 w-4 text-sky-500" aria-hidden="true" />
            </p>
            <p className="text-2xl font-bold">{activeCount}</p>
            <p className="text-[11px] text-muted-foreground">
              {allActive.filter((t) => !t.assignee_id).length} belum di-assign
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              SLA Compliance Rate
              <TrendingUp className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            </p>
            <p
              className={cn(
                'text-2xl font-bold',
                slaComplianceRate !== null && slaComplianceRate < 85
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              )}
            >
              {slaComplianceRate !== null ? `${slaComplianceRate}%` : '-'}
            </p>
            <p className="text-[11px] text-muted-foreground">Target standar: ≥ 85%</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              Rata-rata MTTR
              <Timer className="h-4 w-4 text-indigo-500" aria-hidden="true" />
            </p>
            <p className="text-2xl font-bold">{formatDurationMinutes(avgMttrMinutes)}</p>
            <p className="text-[11px] text-muted-foreground">Durasi efektif penyelesaian</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              Rata-rata FRT
              <Clock className="h-4 w-4 text-amber-500" aria-hidden="true" />
            </p>
            <p className="text-2xl font-bold">{formatDurationMinutes(avgFrtMinutes)}</p>
            <p className="text-[11px] text-muted-foreground">Waktu respons awal tim IT</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <AdminDashboardCharts
        categoryData={categoryData}
        statusData={statusData}
        priorityData={priorityData}
        trendData={trendData}
      />

      {/* Tiket Kritis / Mendekati Breach */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-destructive" aria-hidden="true" />
              Tiket Kritis &amp; Mendekati SLA Breach
            </CardTitle>
            <CardDescription>
              Daftar tiket aktif prioritas Critical atau berstatus SLA Warning / Breached.
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/tickets">
              Semua Tiket
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {criticalOrRiskTickets.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              Tidak ada tiket kritis atau mendekati SLA breach saat ini.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {criticalOrRiskTickets.map((t) => (
                <Link
                  key={t.id}
                  href={`/tickets/${t.id}`}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between hover:bg-secondary/40 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-primary">
                        {t.ticket_number}
                      </span>
                      <TicketTypeBadge type={t.ticket_type} />
                      <StatusBadge status={t.status} />
                    </div>
                    <p className="font-medium text-sm truncate">{t.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Teknisi:{' '}
                      {t.assignee?.full_name ??
                        (t.assignee_id ? 'Tim IT (Ditugaskan)' : 'Belum di-assign')}{' '}
                      · Pelapor: {t.requester?.full_name ?? '-'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <PriorityBadge priority={t.priority} />
                    <SlaBadge
                      ticket={t}
                      warningThresholdPercent={warningMap[t.priority] ?? 75}
                    />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tabel Beban Kerja & Performa Teknisi */}
      <Card>
        <CardHeader>
          <CardTitle>Beban Kerja &amp; Performa Teknisi</CardTitle>
          <CardDescription>
            Pantau jumlah tiket aktif dan kinerja penyelesaian per teknisi ({selectedRange.label}).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveTableWrapper label="Tabel beban kerja dan performa teknisi">
            <Table>
              <TableCaption>Beban kerja dan performa SLA tim IT</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama Teknisi</TableHead>
                  <TableHead>Spesialisasi</TableHead>
                  <TableHead className="text-right">Tiket Aktif</TableHead>
                  <TableHead className="text-right">Selesai ({selectedRange.label})</TableHead>
                  <TableHead className="text-right">Rata-rata MTTR</TableHead>
                  <TableHead className="text-right">SLA Compliance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {workloadRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      Belum ada teknisi aktif terdaftar.
                    </TableCell>
                  </TableRow>
                ) : (
                  workloadRows.map(({ tech, activeAssigned, doneCount, avgMttr, slaRate }) => (
                    <TableRow key={tech.id}>
                      <TableCell>
                        <p className="font-medium">{tech.full_name}</p>
                        <p className="text-xs text-muted-foreground">{tech.email}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {tech.team_specialty
                            ? TEAM_SPECIALTY_LABELS[tech.team_specialty]
                            : USER_ROLE_LABELS[tech.role]}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-semibold">{activeAssigned}</TableCell>
                      <TableCell className="text-right">{doneCount}</TableCell>
                      <TableCell className="text-right">
                        {formatDurationMinutes(avgMttr)}
                      </TableCell>
                      <TableCell className="text-right">
                        {slaRate !== null ? (
                          <Badge variant={slaRate >= 85 ? 'success' : 'warning'}>
                            {slaRate}%
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </ResponsiveTableWrapper>
        </CardContent>
      </Card>
    </div>
  );
}
