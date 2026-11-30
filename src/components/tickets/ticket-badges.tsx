import {
  AlertTriangle,
  AppWindow,
  CheckCircle2,
  Clock,
  Cpu,
  Flame,
  PauseCircle,
  ShieldAlert,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { computeResolutionSla } from '@/lib/sla';
import {
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  TICKET_TYPE_LABELS,
} from '@/lib/utils';
import type { Ticket, TicketPriority, TicketStatus, TicketType } from '@/types/database';

export function StatusBadge({ status }: { status: TicketStatus }) {
  const variantMap: Record<
    TicketStatus,
    'info' | 'default' | 'warning' | 'success' | 'secondary'
  > = {
    open: 'info',
    in_progress: 'default',
    pending_user: 'warning',
    resolved: 'success',
    closed: 'secondary',
  };

  return <Badge variant={variantMap[status]}>{TICKET_STATUS_LABELS[status]}</Badge>;
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  const variantMap: Record<
    TicketPriority,
    'secondary' | 'info' | 'warning' | 'destructive'
  > = {
    low: 'secondary',
    medium: 'info',
    high: 'warning',
    critical: 'destructive',
  };

  return (
    <Badge variant={variantMap[priority]}>
      {priority === 'critical' && <Flame className="h-3 w-3" aria-hidden="true" />}
      {TICKET_PRIORITY_LABELS[priority]}
    </Badge>
  );
}

export function TicketTypeBadge({ type }: { type: TicketType }) {
  return type === 'application' ? (
    <Badge variant="purple">
      <AppWindow className="h-3 w-3" aria-hidden="true" />
      {TICKET_TYPE_LABELS.application}
    </Badge>
  ) : (
    <Badge variant="outline">
      <Cpu className="h-3 w-3" aria-hidden="true" />
      {TICKET_TYPE_LABELS.hardware}
    </Badge>
  );
}

export function SlaBadge({
  ticket,
  warningThresholdPercent = 75,
  showDetail = false,
}: {
  ticket: Pick<
    Ticket,
    | 'status'
    | 'created_at'
    | 'sla_resolution_due_at'
    | 'sla_paused_at'
    | 'sla_paused_seconds'
    | 'sla_resolution_breached'
    | 'resolved_at'
  >;
  warningThresholdPercent?: number;
  showDetail?: boolean;
}) {
  const sla = computeResolutionSla(ticket, warningThresholdPercent);

  const config = {
    on_track: { variant: 'success' as const, Icon: Clock },
    warning: { variant: 'warning' as const, Icon: AlertTriangle },
    breached: { variant: 'destructive' as const, Icon: ShieldAlert },
    paused: { variant: 'secondary' as const, Icon: PauseCircle },
    met: { variant: 'success' as const, Icon: CheckCircle2 },
  }[sla.state];

  const Icon = config.Icon;

  return (
    <Badge variant={config.variant} title={`${sla.label} — ${sla.detail}`}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{showDetail ? `${sla.label} · ${sla.detail}` : sla.detail}</span>
    </Badge>
  );
}
