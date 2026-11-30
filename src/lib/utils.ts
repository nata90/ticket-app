import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type {
  TeamSpecialty,
  TicketPriority,
  TicketStatus,
  TicketType,
  UserRole,
} from '@/types/database';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  pending_user: 'Pending User',
  resolved: 'Resolved',
  closed: 'Closed',
};

export const TICKET_PRIORITY_LABELS: Record<TicketPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export const TICKET_PRIORITY_GUIDES: Record<TicketPriority, string> = {
  low: 'Pertanyaan minor atau gangguan kecil yang tidak menghambat pekerjaan utama.',
  medium: 'Gangguan sebagian namun masih ada solusi sementara (workaround).',
  high: 'Fitur penting error tanpa workaround atau perangkat kerja utama rusak.',
  critical: 'Sistem utama down / banyak pengguna lumpuh / perangkat kritikal mati total.',
};

export const TICKET_TYPE_LABELS: Record<TicketType, string> = {
  application: 'Aplikasi',
  hardware: 'Hardware',
};

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  requester: 'Requester',
  technician: 'Teknisi',
  admin: 'Admin',
};

export const TEAM_SPECIALTY_LABELS: Record<TeamSpecialty, string> = {
  application: 'Tim Aplikasi',
  hardware: 'Tim Hardware',
  both: 'Aplikasi & Hardware',
};

export const ACTIVITY_ACTION_LABELS: Record<string, string> = {
  created: 'Membuat tiket',
  status_changed: 'Mengubah status',
  assigned: 'Menetapkan teknisi',
  priority_changed: 'Mengubah prioritas',
  transferred: 'Mentransfer tim / kategori',
  reopened: 'Membuka kembali tiket',
  auto_closed: 'Ditutup otomatis oleh sistem',
  sla_paused: 'Menjeda timer SLA',
  sla_resumed: 'Melanjutkan timer SLA',
};

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Jakarta',
});

const dateOnlyFormatter = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeZone: 'Asia/Jakarta',
});

const relativeFormatter = new Intl.RelativeTimeFormat('id-ID', { numeric: 'auto' });

export function formatDateTimeId(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '-';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '-';
  return `${dateTimeFormatter.format(date)} WIB`;
}

export function formatDateOnlyId(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '-';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '-';
  return dateOnlyFormatter.format(date);
}

export function formatRelativeTimeId(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '-';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '-';

  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const abs = Math.abs(diffSeconds);

  if (abs < 60) return 'baru saja';
  if (abs < 3600) return relativeFormatter.format(Math.round(diffSeconds / 60), 'minute');
  if (abs < 86400) return relativeFormatter.format(Math.round(diffSeconds / 3600), 'hour');
  if (abs < 2592000) return relativeFormatter.format(Math.round(diffSeconds / 86400), 'day');
  return formatDateOnlyId(date);
}

export function formatDurationMinutes(totalMinutes: number | null | undefined): string {
  if (totalMinutes == null || Number.isNaN(totalMinutes) || totalMinutes < 0) return '-';
  const mins = Math.round(totalMinutes);
  if (mins < 60) return `${mins} menit`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) {
    return remMins > 0 ? `${hours} jam ${remMins} mnt` : `${hours} jam`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days} hari ${remHours} jam` : `${days} hari`;
}

export function getInitials(name: string | null | undefined): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function interpolateCannedResponse(
  template: string,
  variables: {
    requester_name?: string;
    ticket_number?: string;
    technician_name?: string;
  }
): string {
  return template
    .replaceAll('{{requester_name}}', variables.requester_name || 'Rekan')
    .replaceAll('{{ticket_number}}', variables.ticket_number || '')
    .replaceAll('{{technician_name}}', variables.technician_name || 'Tim IT');
}
