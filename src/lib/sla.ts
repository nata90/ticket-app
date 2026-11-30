import type { Ticket, TicketPriority } from '@/types/database';

export type SlaVisualState = 'on_track' | 'warning' | 'breached' | 'paused' | 'met';

export interface SlaComputation {
  state: SlaVisualState;
  label: string;
  detail: string;
  remainingMs: number;
  percentUsed: number;
  isBreached: boolean;
}

export const DEFAULT_WARNING_THRESHOLD_PERCENT = 75;

export const DEFAULT_SLA_MINUTES: Record<
  TicketPriority,
  { firstResponse: number; resolution: number; warningPercent: number }
> = {
  critical: { firstResponse: 15, resolution: 240, warningPercent: 75 },
  high: { firstResponse: 30, resolution: 480, warningPercent: 75 },
  medium: { firstResponse: 120, resolution: 1440, warningPercent: 75 },
  low: { firstResponse: 240, resolution: 4320, warningPercent: 75 },
};

export function formatRemainingDuration(ms: number): string {
  const absSeconds = Math.floor(Math.abs(ms) / 1000);
  if (absSeconds < 60) return '< 1 menit';

  const totalMinutes = Math.floor(absSeconds / 60);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return hours > 0 ? `${days}h ${hours}j` : `${days} hari`;
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours}j ${minutes}m` : `${hours} jam`;
  }
  return `${minutes} menit`;
}

export function computeResolutionSla(
  ticket: Pick<
    Ticket,
    | 'status'
    | 'created_at'
    | 'sla_resolution_due_at'
    | 'sla_paused_at'
    | 'sla_paused_seconds'
    | 'sla_resolution_breached'
    | 'resolved_at'
  >,
  warningThresholdPercent = DEFAULT_WARNING_THRESHOLD_PERCENT,
  nowMs = Date.now()
): SlaComputation {
  const createdMs = new Date(ticket.created_at).getTime();
  const dueMs = new Date(ticket.sla_resolution_due_at).getTime();
  const pausedMs = (ticket.sla_paused_seconds ?? 0) * 1000;

  // Sudah Resolved atau Closed
  if (ticket.status === 'resolved' || ticket.status === 'closed') {
    const resolvedMs = ticket.resolved_at ? new Date(ticket.resolved_at).getTime() : nowMs;
    const breached = ticket.sla_resolution_breached || resolvedMs > dueMs;
    const diff = dueMs - resolvedMs;

    if (breached) {
      return {
        state: 'breached',
        label: 'SLA Terlewati',
        detail: `Terlambat ${formatRemainingDuration(Math.abs(diff))}`,
        remainingMs: diff,
        percentUsed: 100,
        isBreached: true,
      };
    }

    return {
      state: 'met',
      label: 'SLA Tercapai',
      detail: `Selesai ${formatRemainingDuration(diff)} sebelum batas`,
      remainingMs: diff,
      percentUsed: 100,
      isBreached: false,
    };
  }

  // Sedang dijeda (Pending User)
  if (ticket.status === 'pending_user') {
    const pauseRefMs = ticket.sla_paused_at ? new Date(ticket.sla_paused_at).getTime() : nowMs;
    const remainingAtPause = dueMs - pauseRefMs;
    return {
      state: 'paused',
      label: 'SLA Dijeda',
      detail:
        remainingAtPause > 0
          ? `Sisa ${formatRemainingDuration(remainingAtPause)} (menunggu pengguna)`
          : 'Menunggu respons pengguna',
      remainingMs: remainingAtPause,
      percentUsed: 0,
      isBreached: ticket.sla_resolution_breached || remainingAtPause < 0,
    };
  }

  // Aktif (Open / In Progress)
  const remainingMs = dueMs - nowMs;
  const effectiveTotalMs = Math.max(dueMs - createdMs - pausedMs, 60_000);
  const effectiveElapsedMs = Math.max(nowMs - createdMs - pausedMs, 0);
  const percentUsed = Math.min(100, Math.round((effectiveElapsedMs / effectiveTotalMs) * 100));

  if (ticket.sla_resolution_breached || remainingMs <= 0) {
    return {
      state: 'breached',
      label: 'Breached',
      detail: `Lewat ${formatRemainingDuration(Math.abs(remainingMs))}`,
      remainingMs,
      percentUsed: 100,
      isBreached: true,
    };
  }

  if (percentUsed >= warningThresholdPercent) {
    return {
      state: 'warning',
      label: 'Warning',
      detail: `Sisa ${formatRemainingDuration(remainingMs)}`,
      remainingMs,
      percentUsed,
      isBreached: false,
    };
  }

  return {
    state: 'on_track',
    label: 'On Track',
    detail: `Sisa ${formatRemainingDuration(remainingMs)}`,
    remainingMs,
    percentUsed,
    isBreached: false,
  };
}

export function computeFirstResponseSla(
  ticket: Pick<
    Ticket,
    'created_at' | 'sla_response_due_at' | 'first_responded_at' | 'sla_response_breached' | 'status'
  >,
  warningThresholdPercent = DEFAULT_WARNING_THRESHOLD_PERCENT,
  nowMs = Date.now()
): SlaComputation {
  const createdMs = new Date(ticket.created_at).getTime();
  const dueMs = new Date(ticket.sla_response_due_at).getTime();

  if (ticket.first_responded_at) {
    const respondedMs = new Date(ticket.first_responded_at).getTime();
    const breached = ticket.sla_response_breached || respondedMs > dueMs;
    const diff = dueMs - respondedMs;
    return breached
      ? {
          state: 'breached',
          label: 'FRT Terlewati',
          detail: `Terlambat ${formatRemainingDuration(Math.abs(diff))}`,
          remainingMs: diff,
          percentUsed: 100,
          isBreached: true,
        }
      : {
          state: 'met',
          label: 'FRT Tercapai',
          detail: `Direspons dalam ${formatRemainingDuration(respondedMs - createdMs)}`,
          remainingMs: diff,
          percentUsed: 100,
          isBreached: false,
        };
  }

  if (ticket.status === 'resolved' || ticket.status === 'closed') {
    return {
      state: 'met',
      label: 'Selesai',
      detail: 'Tiket sudah diselesaikan',
      remainingMs: 0,
      percentUsed: 100,
      isBreached: ticket.sla_response_breached,
    };
  }

  const remainingMs = dueMs - nowMs;
  const totalMs = Math.max(dueMs - createdMs, 60_000);
  const elapsedMs = Math.max(nowMs - createdMs, 0);
  const percentUsed = Math.min(100, Math.round((elapsedMs / totalMs) * 100));

  if (ticket.sla_response_breached || remainingMs <= 0) {
    return {
      state: 'breached',
      label: 'FRT Breached',
      detail: `Lewat ${formatRemainingDuration(Math.abs(remainingMs))}`,
      remainingMs,
      percentUsed: 100,
      isBreached: true,
    };
  }

  if (percentUsed >= warningThresholdPercent) {
    return {
      state: 'warning',
      label: 'FRT Warning',
      detail: `Sisa ${formatRemainingDuration(remainingMs)}`,
      remainingMs,
      percentUsed,
      isBreached: false,
    };
  }

  return {
    state: 'on_track',
    label: 'FRT On Track',
    detail: `Sisa ${formatRemainingDuration(remainingMs)}`,
    remainingMs,
    percentUsed,
    isBreached: false,
  };
}
