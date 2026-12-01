'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  AppWindow,
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Cpu,
  Hand,
  Loader2,
  Lock,
  MessageSquare,
  MessageSquareQuote,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Search,
  Send,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { addCommentAction } from '@/actions/comments';
import {
  assignTicketAction,
  claimTicketAction,
  confirmCloseTicketAction,
  reopenTicketAction,
  triageTicketAction,
  updateTicketStatusAction,
} from '@/actions/tickets';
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { computeFirstResponseSla, computeResolutionSla } from '@/lib/sla';
import {
  ACTIVITY_ACTION_LABELS,
  cn,
  formatDateTimeId,
  formatDurationMinutes,
  formatRelativeTimeId,
  getInitials,
  interpolateCannedResponse,
  TEAM_SPECIALTY_LABELS,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  TICKET_TYPE_LABELS,
  USER_ROLE_LABELS,
} from '@/lib/utils';
import type {
  CannedResponse,
  Profile,
  TicketActivity,
  TicketComment,
  TicketPriority,
  TicketSubcategory,
  TicketType,
  TicketWithRelations,
} from '@/types/database';

export interface TechnicianOption {
  id: string;
  full_name: string;
  role: 'technician' | 'admin';
  team_specialty: 'application' | 'hardware' | 'both' | null;
  activeTicketCount: number;
}

interface TicketDetailClientProps {
  profile: Profile;
  ticket: TicketWithRelations;
  comments: TicketComment[];
  activities: TicketActivity[];
  cannedResponses: CannedResponse[];
  technicians: TechnicianOption[];
  subcategories: TicketSubcategory[];
  warningThresholdPercent: number;
  autoCloseDays: number;
}

export function TicketDetailClient({
  profile,
  ticket,
  comments,
  activities,
  cannedResponses,
  technicians,
  subcategories,
  warningThresholdPercent,
  autoCloseDays,
}: TicketDetailClientProps) {
  const router = useRouter();
  const isStaff = profile.role === 'technician' || profile.role === 'admin';
  const isRequesterOwner = ticket.requester_id === profile.id;
  const canManageStatus =
    ticket.status !== 'closed' &&
    (profile.role === 'admin' ||
      (profile.role === 'technician' &&
        (!ticket.assignee_id || ticket.assignee_id === profile.id)));

  // States
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [commentBody, setCommentBody] = React.useState('');
  const [isInternal, setIsInternal] = React.useState(false);

  // Resolve Dialog
  const [resolveOpen, setResolveOpen] = React.useState(false);
  const [resolutionSummary, setResolutionSummary] = React.useState(
    ticket.resolution_summary ?? ''
  );

  // Reopen Dialog
  const [reopenOpen, setReopenOpen] = React.useState(false);
  const [reopenReason, setReopenReason] = React.useState('');

  // Triage / Transfer Dialog
  const [triageOpen, setTriageOpen] = React.useState(false);
  const [triagePriority, setTriagePriority] = React.useState<TicketPriority>(ticket.priority);
  const [triageType, setTriageType] = React.useState<TicketType>(ticket.ticket_type);
  const [triageSubcategory, setTriageSubcategory] = React.useState<string>(ticket.subcategory_id);
  const [clearAssigneeOnTransfer, setClearAssigneeOnTransfer] = React.useState(true);

  // Canned Response Picker Dialog
  const [cannedOpen, setCannedOpen] = React.useState(false);
  const [cannedSearch, setCannedSearch] = React.useState('');
  const [cannedFilter, setCannedFilter] = React.useState<'all' | 'general' | 'application' | 'hardware'>('all');

  const resSla = computeResolutionSla(ticket, warningThresholdPercent);
  const frtSla = computeFirstResponseSla(ticket, warningThresholdPercent);

  const filteredSubcategories = React.useMemo(
    () => subcategories.filter((s) => s.ticket_type === triageType),
    [subcategories, triageType]
  );

  const filteredCanned = React.useMemo(() => {
    const q = cannedSearch.trim().toLowerCase();
    return cannedResponses.filter((item) => {
      if (cannedFilter === 'general' && item.ticket_type !== null) return false;
      if (cannedFilter === 'application' && item.ticket_type !== 'application') return false;
      if (cannedFilter === 'hardware' && item.ticket_type !== 'hardware') return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) || item.body.toLowerCase().includes(q)
      );
    });
  }, [cannedResponses, cannedSearch, cannedFilter]);

  async function handleClaim() {
    setBusyAction('claim');
    const res = await claimTicketAction(ticket.id);
    setBusyAction(null);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal mengambil tiket.');
      return;
    }
    toast.success(res.message);
    router.refresh();
  }

  async function handleAssign(nextAssignee: string) {
    setBusyAction('assign');
    const res = await assignTicketAction({
      ticket_id: ticket.id,
      assignee_id: nextAssignee === '__unassigned__' ? null : nextAssignee,
    });
    setBusyAction(null);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal menetapkan teknisi.');
      return;
    }
    toast.success(res.message);
    router.refresh();
  }

  async function handleStatusChange(
    nextStatus: 'in_progress' | 'pending_user' | 'resolved' | 'closed',
    summary?: string
  ) {
    setBusyAction(nextStatus);
    const res = await updateTicketStatusAction({
      ticket_id: ticket.id,
      status: nextStatus,
      resolution_summary: summary,
    });
    setBusyAction(null);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal mengubah status.');
      return;
    }
    toast.success(res.message);
    setResolveOpen(false);
    router.refresh();
  }

  async function handleConfirmClose() {
    setBusyAction('close');
    const res = await confirmCloseTicketAction(ticket.id);
    setBusyAction(null);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal menutup tiket.');
      return;
    }
    toast.success(res.message);
    router.refresh();
  }

  async function handleReopenSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusyAction('reopen');
    const res = await reopenTicketAction({
      ticket_id: ticket.id,
      reason: reopenReason,
    });
    setBusyAction(null);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal membuka kembali tiket.');
      return;
    }
    toast.success(res.message);
    setReopenReason('');
    setReopenOpen(false);
    router.refresh();
  }

  async function handleTriageSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!triageSubcategory) {
      toast.error('Pilih sub-kategori terlebih dahulu.');
      return;
    }
    setBusyAction('triage');
    const res = await triageTicketAction({
      ticket_id: ticket.id,
      priority: triagePriority,
      ticket_type: triageType,
      subcategory_id: triageSubcategory,
      clear_assignee_on_transfer:
        triageType !== ticket.ticket_type ? clearAssigneeOnTransfer : false,
    });
    setBusyAction(null);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal menyimpan perubahan triage.');
      return;
    }
    toast.success(res.message);
    setTriageOpen(false);
    router.refresh();
  }

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!commentBody.trim()) {
      toast.error('Tulis pesan terlebih dahulu.');
      return;
    }
    setBusyAction('comment');
    const res = await addCommentAction({
      ticket_id: ticket.id,
      body: commentBody.trim(),
      is_internal: isStaff ? isInternal : false,
    });
    setBusyAction(null);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal mengirim pesan.');
      return;
    }
    toast.success(res.message);
    setCommentBody('');
    router.refresh();
  }

  function handleInsertTemplate(template: CannedResponse) {
    const interpolated = interpolateCannedResponse(template.body, {
      requester_name: ticket.requester?.full_name,
      ticket_number: ticket.ticket_number,
      technician_name: profile.full_name,
    });
    setCommentBody((prev) => (prev.trim() ? `${prev}\n\n${interpolated}` : interpolated));
    setCannedOpen(false);
    toast.success(`Template "${template.title}" disisipkan.`);
  }

  return (
    <div className="space-y-6">
      {/* Header Navigation */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" asChild aria-label="Kembali ke daftar tiket">
            <Link href="/tickets">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-primary">
                {ticket.ticket_number}
              </span>
              <TicketTypeBadge type={ticket.ticket_type} />
              <PriorityBadge priority={ticket.priority} />
              <StatusBadge status={ticket.status} />
              {ticket.reopen_count > 0 && (
                <Badge variant="warning">Reopen {ticket.reopen_count}x</Badge>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight leading-snug">
              {ticket.title}
            </h1>
            <p className="text-xs text-muted-foreground">
              Dilaporkan oleh <strong className="text-foreground">{ticket.requester?.full_name}</strong>{' '}
              {ticket.requester?.department?.name ? `(${ticket.requester.department.name})` : ''} ·{' '}
              {formatDateTimeId(ticket.created_at)}
            </p>
          </div>
        </div>

        {/* Tombol Cepat Self-Claim & Triage */}
        {isStaff && ticket.status !== 'closed' && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {ticket.status === 'open' && !ticket.assignee_id && (
              <Button onClick={handleClaim} disabled={busyAction !== null}>
                {busyAction === 'claim' ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Hand className="h-4 w-4" aria-hidden="true" />
                )}
                Ambil Tiket
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => {
                setTriagePriority(ticket.priority);
                setTriageType(ticket.ticket_type);
                setTriageSubcategory(ticket.subcategory_id);
                setTriageOpen(true);
              }}
            >
              <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
              Triage / Transfer Tim
            </Button>
          </div>
        )}
      </div>

      {/* Banner Konfirmasi Requester saat Status = Resolved (PRD US-08) */}
      {ticket.status === 'resolved' && (isRequesterOwner || profile.role === 'admin') && (
        <div
          role="region"
          aria-label="Konfirmasi penyelesaian tiket"
          className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-4 dark:border-emerald-900 dark:bg-emerald-950/50"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="font-semibold text-sm text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Tiket telah ditandai selesai (Resolved) oleh Tim IT
              </p>
              <p className="text-xs text-emerald-800/90 dark:text-emerald-300/90">
                Mohon pastikan kendala Anda sudah teratasi. Jika tidak ada tindakan, tiket akan
                ditutup otomatis setelah <strong>{autoCloseDays} hari</strong> sejak{' '}
                {formatDateTimeId(ticket.resolved_at)}.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button
                size="sm"
                onClick={handleConfirmClose}
                disabled={busyAction !== null}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {busyAction === 'close' ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                )}
                Konfirmasi Selesai
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setReopenOpen(true)}
                disabled={busyAction !== null}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Buka Kembali Tiket
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main 2-column Layout */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column: Description, Dynamic Specs, Resolution, Comments & Activity */}
        <div className="space-y-6 lg:col-span-2">
          {/* Deskripsi & Spesifikasi */}
          <Card>
            <CardHeader>
              <CardTitle>Deskripsi Kendala &amp; Detail Teknis</CardTitle>
              <CardDescription>
                Sub-kategori: <strong className="text-foreground">{ticket.subcategory?.name ?? '-'}</strong>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                {ticket.description}
              </div>

              <Separator />

              {ticket.ticket_type === 'application' ? (
                <div className="grid gap-3 sm:grid-cols-2 text-sm">
                  <div className="rounded-lg bg-secondary/60 p-3">
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <AppWindow className="h-3.5 w-3.5" aria-hidden="true" />
                      Nama Aplikasi
                    </p>
                    <p className="font-medium mt-0.5">
                      {ticket.application?.name ?? '-'}
                      {ticket.application?.code ? ` (${ticket.application.code})` : ''}
                    </p>
                  </div>
                  <div className="rounded-lg bg-secondary/60 p-3">
                    <p className="text-xs text-muted-foreground">Modul / Fitur</p>
                    <p className="font-medium mt-0.5">{ticket.app_module || '-'}</p>
                  </div>
                  <div className="rounded-lg bg-secondary/60 p-3">
                    <p className="text-xs text-muted-foreground">URL / Environment</p>
                    <p className="font-medium mt-0.5">{ticket.app_environment || '-'}</p>
                  </div>
                  {ticket.error_message && (
                    <div className="rounded-lg bg-secondary/60 p-3 sm:col-span-2">
                      <p className="text-xs text-muted-foreground mb-1">
                        Pesan Error / Langkah Reproduksi
                      </p>
                      <pre className="whitespace-pre-wrap font-mono text-xs bg-background/80 rounded-md p-2.5 border border-border">
                        {ticket.error_message}
                      </pre>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3 text-sm">
                  <div className="rounded-lg bg-secondary/60 p-3">
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                      Jenis Perangkat
                    </p>
                    <p className="font-medium mt-0.5">{ticket.hardware_type?.name ?? '-'}</p>
                  </div>
                  <div className="rounded-lg bg-secondary/60 p-3">
                    <p className="text-xs text-muted-foreground">Lokasi / Ruangan</p>
                    <p className="font-medium mt-0.5">
                      {ticket.location?.name ?? '-'}
                      {ticket.location?.building_floor
                        ? ` (${ticket.location.building_floor})`
                        : ''}
                    </p>
                  </div>
                  <div className="rounded-lg bg-secondary/60 p-3">
                    <p className="text-xs text-muted-foreground">Kode Aset / SN</p>
                    <p className="font-mono font-medium mt-0.5">{ticket.asset_code || '-'}</p>
                  </div>
                </div>
              )}

              {ticket.resolution_summary && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/40">
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300 mb-1">
                    Catatan Penyelesaian (Resolution Summary)
                  </p>
                  <p className="whitespace-pre-wrap text-sm text-foreground">
                    {ticket.resolution_summary}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Tabs: Percakapan & Activity Log */}
          <Card>
            <CardContent className="pt-5">
              <Tabs defaultValue="comments">
                <TabsList>
                  <TabsTrigger value="comments">
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    Percakapan ({comments.length})
                  </TabsTrigger>
                  <TabsTrigger value="activity">
                    <Activity className="h-4 w-4" aria-hidden="true" />
                    Activity Log ({activities.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="comments" className="space-y-5">
                  {/* List Komentar */}
                  <div className="space-y-3">
                    {comments.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                        Belum ada komentar. Mulai percakapan untuk koordinasi penanganan tiket.
                      </div>
                    ) : (
                      comments.map((c) => {
                        const authorRole = c.author?.role ?? 'requester';
                        return (
                          <div
                            key={c.id}
                            className={cn(
                              'rounded-xl border p-4 space-y-2',
                              c.is_internal
                                ? 'border-amber-300 bg-amber-50/80 dark:border-amber-800/80 dark:bg-amber-950/40'
                                : 'border-border bg-card'
                            )}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                                  {getInitials(c.author?.full_name)}
                                </span>
                                <span className="text-sm font-semibold">
                                  {c.author?.full_name ?? 'Pengguna'}
                                </span>
                                <Badge
                                  variant={
                                    authorRole === 'admin'
                                      ? 'purple'
                                      : authorRole === 'technician'
                                        ? 'info'
                                        : 'secondary'
                                  }
                                >
                                  {USER_ROLE_LABELS[authorRole]}
                                </Badge>
                                {c.is_internal && (
                                  <Badge variant="warning">
                                    <Lock className="h-3 w-3" aria-hidden="true" />
                                    Catatan Internal (Privat Tim IT)
                                  </Badge>
                                )}
                              </div>
                              <time
                                dateTime={c.created_at}
                                title={formatDateTimeId(c.created_at)}
                                className="text-xs text-muted-foreground"
                              >
                                {formatRelativeTimeId(c.created_at)} ·{' '}
                                {formatDateTimeId(c.created_at)}
                              </time>
                            </div>
                            <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground pl-9">
                              {c.body}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Form Kirim Komentar / Internal Note */}
                  {ticket.status !== 'closed' ? (
                    <form
                      onSubmit={handleCommentSubmit}
                      className={cn(
                        'rounded-xl border p-4 space-y-3',
                        isStaff && isInternal
                          ? 'border-amber-300 bg-amber-50/50 dark:border-amber-800/70 dark:bg-amber-950/30'
                          : 'border-border bg-secondary/30'
                      )}
                    >
                      {isStaff && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="inline-flex rounded-lg bg-secondary p-1 text-xs">
                            <button
                              type="button"
                              onClick={() => setIsInternal(false)}
                              className={cn(
                                'rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer',
                                !isInternal
                                  ? 'bg-card text-foreground shadow-xs'
                                  : 'text-muted-foreground hover:text-foreground'
                              )}
                            >
                              Balasan Publik
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsInternal(true)}
                              className={cn(
                                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer',
                                isInternal
                                  ? 'bg-amber-500 text-white shadow-xs'
                                  : 'text-muted-foreground hover:text-foreground'
                              )}
                            >
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              Catatan Internal
                            </button>
                          </div>

                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setCannedOpen(true)}
                          >
                            <MessageSquareQuote className="h-3.5 w-3.5" aria-hidden="true" />
                            Sisipkan Template
                          </Button>
                        </div>
                      )}

                      {ticket.status === 'pending_user' && isRequesterOwner && (
                        <p className="text-xs text-amber-700 dark:text-amber-300">
                          Mengirim balasan akan otomatis melanjutkan penanganan tiket ke status{' '}
                          <strong>In Progress</strong> dan melanjutkan timer SLA.
                        </p>
                      )}

                      <Textarea
                        value={commentBody}
                        onChange={(e) => setCommentBody(e.target.value)}
                        rows={3}
                        placeholder={
                          isStaff && isInternal
                            ? 'Tulis catatan internal khusus Tim IT (tidak terlihat oleh Requester)...'
                            : 'Tulis balasan atau informasi tambahan...'
                        }
                        aria-label={
                          isStaff && isInternal ? 'Catatan internal tim IT' : 'Komentar publik'
                        }
                      />

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-muted-foreground">
                          {isStaff && isInternal
                            ? 'Hanya Technician dan Admin yang dapat membaca catatan ini.'
                            : 'Terlihat oleh pelapor dan tim IT.'}
                        </span>
                        <Button
                          type="submit"
                          size="sm"
                          disabled={busyAction !== null || !commentBody.trim()}
                          variant={isStaff && isInternal ? 'secondary' : 'default'}
                        >
                          {busyAction === 'comment' ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : isStaff && isInternal ? (
                            <Lock className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Send className="h-4 w-4" aria-hidden="true" />
                          )}
                          {isStaff && isInternal ? 'Simpan Catatan Internal' : 'Kirim Balasan'}
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="rounded-lg bg-secondary/60 p-3 text-center text-xs text-muted-foreground">
                      Tiket ini sudah berstatus <strong>Closed</strong>. Percakapan bersifat
                      read-only.
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="activity">
                  <ol className="relative border-l border-border ml-3 space-y-4 pl-6 py-1">
                    {activities.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Belum ada catatan aktivitas.</p>
                    ) : (
                      activities.map((act) => (
                        <li key={act.id} className="relative">
                          <span
                            aria-hidden="true"
                            className="absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-card"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-1 text-sm">
                            <p className="font-medium text-foreground">
                              {act.actor?.full_name ?? 'Sistem Otomatis'}{' '}
                              <span className="font-normal text-muted-foreground">
                                — {ACTIVITY_ACTION_LABELS[act.action] ?? act.action}
                              </span>
                            </p>
                            <time
                              dateTime={act.created_at}
                              className="text-xs text-muted-foreground"
                            >
                              {formatDateTimeId(act.created_at)}
                            </time>
                          </div>
                          {(act.old_value || act.new_value) && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {act.old_value && (
                                <span className="line-through opacity-80">{act.old_value}</span>
                              )}
                              {act.old_value && act.new_value && ' → '}
                              {act.new_value && (
                                <span className="font-semibold text-foreground">
                                  {act.new_value}
                                </span>
                              )}
                            </p>
                          )}
                        </li>
                      ))
                    )}
                  </ol>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>

        {/* Right Sidebar: SLA Monitoring, Status Actions, Assignment */}
        <div className="space-y-6">
          {/* Panel SLA */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
                Pelacakan SLA
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              {/* Resolution SLA */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Target Penyelesaian (RT)
                  </span>
                  <SlaBadge
                    ticket={ticket}
                    warningThresholdPercent={warningThresholdPercent}
                    showDetail
                  />
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      resSla.state === 'breached'
                        ? 'bg-destructive'
                        : resSla.state === 'warning'
                          ? 'bg-amber-500'
                          : resSla.state === 'paused'
                            ? 'bg-slate-400'
                            : 'bg-emerald-500'
                    )}
                    style={{ width: `${Math.min(100, Math.max(4, resSla.percentUsed))}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Batas SLA</span>
                  <span className="font-medium text-foreground">
                    {formatDateTimeId(ticket.sla_resolution_due_at)}
                  </span>
                </div>
                {ticket.sla_paused_seconds > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Total jeda Pending User:{' '}
                    <strong>{formatDurationMinutes(ticket.sla_paused_seconds / 60)}</strong>
                  </p>
                )}
              </div>

              <Separator />

              {/* First Response SLA */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    First Response (FRT)
                  </span>
                  <Badge
                    variant={
                      frtSla.state === 'breached'
                        ? 'destructive'
                        : frtSla.state === 'warning'
                          ? 'warning'
                          : 'success'
                    }
                  >
                    {frtSla.label}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{frtSla.detail}</p>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Target FRT</span>
                  <span className="font-medium text-foreground">
                    {formatDateTimeId(ticket.sla_response_due_at)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Panel Assignment & Status ITIL (Teknisi & Admin) */}
          {isStaff && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                  Penanganan &amp; Lifecycle
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="assignee-select">Teknisi Penanggung Jawab</Label>
                  <Select
                    value={ticket.assignee_id ?? '__unassigned__'}
                    onValueChange={handleAssign}
                    disabled={ticket.status === 'closed' || busyAction !== null}
                  >
                    <SelectTrigger id="assignee-select">
                      <SelectValue placeholder="Pilih teknisi" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__unassigned__">Belum di-assign (Antrean)</SelectItem>
                      {technicians.map((tech) => (
                        <SelectItem key={tech.id} value={tech.id}>
                          {tech.full_name} (
                          {tech.team_specialty
                            ? TEAM_SPECIALTY_LABELS[tech.team_specialty]
                            : USER_ROLE_LABELS[tech.role]}{' '}
                          · {tech.activeTicketCount} aktif)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {canManageStatus && (
                  <>
                    <Separator />
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-muted-foreground">
                        Aksi Status Tiket ({TICKET_STATUS_LABELS[ticket.status]})
                      </p>
                      <div className="grid gap-2">
                        {ticket.status !== 'in_progress' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleStatusChange('in_progress')}
                            disabled={busyAction !== null}
                            className="justify-start"
                          >
                            <PlayCircle className="h-4 w-4 text-primary" aria-hidden="true" />
                            {ticket.status === 'pending_user'
                              ? 'Lanjutkan Penanganan (Resume SLA)'
                              : 'Mulai Kerjakan (In Progress)'}
                          </Button>
                        )}

                        {ticket.status === 'in_progress' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleStatusChange('pending_user')}
                            disabled={busyAction !== null}
                            className="justify-start"
                          >
                            <PauseCircle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                            Tunggu Pengguna (Pause SLA)
                          </Button>
                        )}

                        {(ticket.status === 'in_progress' || ticket.status === 'pending_user') && (
                          <Button
                            size="sm"
                            onClick={() => setResolveOpen(true)}
                            disabled={busyAction !== null}
                            className="justify-start bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            Tandai Selesai (Resolved)
                          </Button>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {/* Ringkasan Metadata */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Informasi Tiket</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Pelapor</span>
                <span className="font-medium text-right">{ticket.requester?.full_name ?? '-'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Email Pelapor</span>
                <span className="font-medium text-right truncate max-w-[180px]">
                  {ticket.requester?.email ?? '-'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Teknisi</span>
                <span className="font-medium text-right">
                  {ticket.assignee?.full_name ??
                    (ticket.assignee_id ? 'Tim IT (Ditugaskan)' : 'Belum di-assign')}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Dibuat</span>
                <span className="font-medium text-right">
                  {formatDateTimeId(ticket.created_at)}
                </span>
              </div>
              {ticket.resolved_at && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Diselesaikan</span>
                  <span className="font-medium text-right">
                    {formatDateTimeId(ticket.resolved_at)}
                  </span>
                </div>
              )}
              {ticket.closed_at && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Ditutup</span>
                  <span className="font-medium text-right">
                    {formatDateTimeId(ticket.closed_at)}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Dialog Resolve (Wajib Resolution Summary) */}
      <Dialog open={resolveOpen} onOpenChange={setResolveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tandai Tiket Selesai (Resolved)</DialogTitle>
            <DialogDescription>
              Tuliskan ringkasan akar masalah dan tindakan penyelesaian. Pelapor akan menerima
              notifikasi untuk mengonfirmasi penutupan tiket.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="resolution-summary">
              Catatan Penyelesaian <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="resolution-summary"
              rows={4}
              value={resolutionSummary}
              onChange={(e) => setResolutionSummary(e.target.value)}
              placeholder="Contoh: Dilakukan reset cache spooler dan reinstall driver printer versi terbaru. Pengujian cetak berhasil normal."
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResolveOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={() => handleStatusChange('resolved', resolutionSummary)}
              disabled={busyAction !== null || resolutionSummary.trim().length < 5}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {busyAction === 'resolved' && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              Simpan &amp; Tandai Resolved
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Reopen (Wajib Alasan) */}
      <Dialog open={reopenOpen} onOpenChange={setReopenOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" aria-hidden="true" />
              Buka Kembali Tiket
            </DialogTitle>
            <DialogDescription>
              Jelaskan mengapa kendala masih terjadi agar tim IT dapat melanjutkan penanganan.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReopenSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reopen-reason">
                Alasan Membuka Kembali <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="reopen-reason"
                rows={3}
                required
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Contoh: Error 500 masih muncul kembali saat export invoice bulan November..."
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setReopenOpen(false)}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={busyAction !== null || reopenReason.trim().length < 5}
              >
                {busyAction === 'reopen' && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                Kirim &amp; Buka Kembali
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Triage & Transfer Tim */}
      <Dialog open={triageOpen} onOpenChange={setTriageOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Triage &amp; Transfer Tim</DialogTitle>
            <DialogDescription>
              Sesuaikan prioritas (memperbarui target SLA otomatis) atau pindahkan kategori antara
              Tim Aplikasi dan Tim Hardware.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleTriageSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="triage-priority">Prioritas</Label>
              <Select
                value={triagePriority}
                onValueChange={(v) => setTriagePriority(v as TicketPriority)}
              >
                <SelectTrigger id="triage-priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(['low', 'medium', 'high', 'critical'] as TicketPriority[]).map((p) => (
                    <SelectItem key={p} value={p}>
                      {TICKET_PRIORITY_LABELS[p]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="triage-type">Kategori Tim</Label>
              <Select
                value={triageType}
                onValueChange={(v) => {
                  const next = v as TicketType;
                  setTriageType(next);
                  const firstMatch = subcategories.find((s) => s.ticket_type === next);
                  setTriageSubcategory(firstMatch?.id ?? '');
                }}
              >
                <SelectTrigger id="triage-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="application">{TICKET_TYPE_LABELS.application}</SelectItem>
                  <SelectItem value="hardware">{TICKET_TYPE_LABELS.hardware}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="triage-sub">Sub-Kategori</Label>
              <Select value={triageSubcategory} onValueChange={setTriageSubcategory}>
                <SelectTrigger id="triage-sub">
                  <SelectValue placeholder="Pilih sub-kategori" />
                </SelectTrigger>
                <SelectContent>
                  {filteredSubcategories.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {triageType !== ticket.ticket_type && (
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <div className="space-y-0.5 pr-3">
                  <Label htmlFor="clear-assignee" className="text-xs font-semibold">
                    Kembalikan ke antrean tim tujuan
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Kosongkan teknisi saat ini agar dapat diambil tim spesialis tujuan.
                  </p>
                </div>
                <Switch
                  id="clear-assignee"
                  checked={clearAssigneeOnTransfer}
                  onCheckedChange={setClearAssigneeOnTransfer}
                />
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTriageOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={busyAction !== null}>
                {busyAction === 'triage' && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                Simpan Triage
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Canned Responses Picker */}
      <Dialog open={cannedOpen} onOpenChange={setCannedOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Sisipkan Canned Response</DialogTitle>
            <DialogDescription>
              Variabel <code>{'{{requester_name}}'}</code>, <code>{'{{ticket_number}}'}</code>, dan{' '}
              <code>{'{{technician_name}}'}</code> akan terisi otomatis.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={cannedSearch}
                onChange={(e) => setCannedSearch(e.target.value)}
                placeholder="Cari template balasan..."
                className="pl-9"
              />
            </div>
            <Select
              value={cannedFilter}
              onValueChange={(v) =>
                setCannedFilter(v as 'all' | 'general' | 'application' | 'hardware')
              }
            >
              <SelectTrigger className="w-full sm:w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kategori</SelectItem>
                <SelectItem value="general">Umum</SelectItem>
                <SelectItem value="application">Aplikasi</SelectItem>
                <SelectItem value="hardware">Hardware</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
            {filteredCanned.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                Tidak ada template yang cocok.{' '}
                <Link href="/canned-responses" className="text-primary hover:underline">
                  Kelola template
                </Link>
              </div>
            ) : (
              filteredCanned.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleInsertTemplate(tpl)}
                  className="w-full rounded-lg border border-border p-3 text-left transition-colors hover:bg-accent/50 cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{tpl.title}</p>
                    <div className="flex items-center gap-1">
                      <Badge variant="outline">
                        {tpl.ticket_type ? TICKET_TYPE_LABELS[tpl.ticket_type] : 'Umum'}
                      </Badge>
                      <Badge variant={tpl.is_global ? 'default' : 'secondary'}>
                        {tpl.is_global ? 'Global' : 'Pribadi'}
                      </Badge>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">{tpl.body}</p>
                </button>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
