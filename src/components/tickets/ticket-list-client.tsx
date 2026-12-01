'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  Hand,
  Loader2,
  PlusCircle,
  RotateCcw,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { claimTicketAction } from '@/actions/tickets';
import {
  PriorityBadge,
  SlaBadge,
  StatusBadge,
  TicketTypeBadge,
} from '@/components/tickets/ticket-badges';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { cn, formatRelativeTimeId } from '@/lib/utils';
import type { Profile, TicketWithRelations } from '@/types/database';

interface TicketTabOption {
  value: string;
  label: string;
}

interface TicketListClientProps {
  profile: Profile;
  tickets: TicketWithRelations[];
  totalCount: number;
  page: number;
  pageSize: number;
  activeTab: string;
  tabs: TicketTabOption[];
  warningThresholds: Record<string, number>;
}

export function TicketListClient({
  profile,
  tickets,
  totalCount,
  page,
  pageSize,
  activeTab,
  tabs,
  warningThresholds,
}: TicketListClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchValue, setSearchValue] = React.useState(searchParams.get('q') ?? '');
  const [claimingId, setClaimingId] = React.useState<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const statusFilter = searchParams.get('status') ?? 'all';
  const priorityFilter = searchParams.get('priority') ?? 'all';
  const typeFilter = searchParams.get('type') ?? 'all';

  function updateParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, val] of Object.entries(updates)) {
      if (!val || val === 'all') {
        params.delete(key);
      } else {
        params.set(key, val);
      }
    }
    if (!('page' in updates)) {
      params.delete('page');
    }
    const qs = params.toString();
    router.push(qs ? `/tickets?${qs}` : '/tickets');
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    updateParams({ q: searchValue.trim() || null });
  }

  async function handleSelfClaim(ticketId: string) {
    setClaimingId(ticketId);
    const res = await claimTicketAction(ticketId);
    setClaimingId(null);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal mengambil tiket.');
      return;
    }
    toast.success(res.message ?? 'Tiket berhasil diambil.');
    router.refresh();
  }

  const canClaim = profile.role === 'technician' || profile.role === 'admin';

  return (
    <div className="space-y-4">
      {/* Tabs */}
      {tabs.length > 1 && (
        <div
          role="tablist"
          aria-label="Filter tampilan tiket"
          className="flex flex-wrap gap-1.5 border-b border-border pb-3"
        >
          {tabs.map((tab) => {
            const isActive = tab.value === activeTab;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => updateParams({ tab: tab.value, page: null })}
                className={cn(
                  'rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer',
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'bg-secondary/70 text-muted-foreground hover:bg-secondary hover:text-foreground'
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2 max-w-md">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Cari nomor tiket atau judul..."
              enterKeyHint="search"
              className="pl-9"
              aria-label="Cari nomor tiket atau judul"
            />
          </div>
          <Button type="submit" variant="secondary">
            Cari
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={statusFilter} onValueChange={(v) => updateParams({ status: v })}>
            <SelectTrigger className="w-[140px]" aria-label="Filter status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="pending_user">Pending User</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
            </SelectContent>
          </Select>

          <Select value={priorityFilter} onValueChange={(v) => updateParams({ priority: v })}>
            <SelectTrigger className="w-[140px]" aria-label="Filter prioritas">
              <SelectValue placeholder="Prioritas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Prioritas</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>

          <Select value={typeFilter} onValueChange={(v) => updateParams({ type: v })}>
            <SelectTrigger className="w-[140px]" aria-label="Filter kategori">
              <SelectValue placeholder="Kategori" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Kategori</SelectItem>
              <SelectItem value="application">Aplikasi</SelectItem>
              <SelectItem value="hardware">Hardware</SelectItem>
            </SelectContent>
          </Select>

          {(searchParams.get('q') ||
            statusFilter !== 'all' ||
            priorityFilter !== 'all' ||
            typeFilter !== 'all') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchValue('');
                router.push(`/tickets?tab=${activeTab}`);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Table */}
      <ResponsiveTableWrapper label="Daftar tiket IT Helpdesk">
        <Table>
          <TableCaption>Daftar tiket troubleshooting IT Helpdesk</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Tiket</TableHead>
              <TableHead>Kategori</TableHead>
              <TableHead>Prioritas</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>SLA</TableHead>
              <TableHead>Pelapor / Teknisi</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tickets.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-36 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                    <p className="text-sm font-medium text-foreground">
                      Tidak ada tiket yang sesuai filter.
                    </p>
                    <p className="text-xs">
                      Coba ubah filter pencarian atau buat tiket baru jika ada kendala.
                    </p>
                    <Button size="sm" asChild className="mt-1">
                      <Link href="/tickets/new">
                        <PlusCircle className="h-4 w-4" aria-hidden="true" />
                        Buat Tiket Baru
                      </Link>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              tickets.map((t) => {
                const isClaimable = canClaim && t.status === 'open' && !t.assignee_id;
                return (
                  <TableRow key={t.id}>
                    <TableCell className="min-w-[240px] max-w-[340px]">
                      <Link
                        href={`/tickets/${t.id}`}
                        className="group block space-y-0.5 focus-visible:outline-none"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-primary group-hover:underline">
                            {t.ticket_number}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {formatRelativeTimeId(t.created_at)}
                          </span>
                        </div>
                        <p className="font-medium text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                          {t.title}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {t.subcategory?.name ?? '-'}
                          {t.ticket_type === 'application' && t.application?.name
                            ? ` · ${t.application.name}`
                            : ''}
                          {t.ticket_type === 'hardware' && t.hardware_type?.name
                            ? ` · ${t.hardware_type.name}`
                            : ''}
                        </p>
                      </Link>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <TicketTypeBadge type={t.ticket_type} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <PriorityBadge priority={t.priority} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <StatusBadge status={t.status} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <SlaBadge
                        ticket={t}
                        warningThresholdPercent={warningThresholds[t.priority] ?? 75}
                      />
                    </TableCell>
                    <TableCell className="min-w-[160px]">
                      <div className="space-y-0.5 text-xs">
                        <p className="truncate font-medium text-foreground">
                          {t.requester?.full_name ?? '-'}
                        </p>
                        <p className="truncate text-muted-foreground">
                          Teknisi:{' '}
                          <span className={t.assignee || t.assignee_id ? 'text-foreground' : 'italic'}>
                            {t.assignee?.full_name ??
                              (t.assignee_id ? 'Tim IT (Ditugaskan)' : 'Belum di-assign')}
                          </span>
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {isClaimable && (
                          <Button
                            size="sm"
                            variant="default"
                            onClick={() => handleSelfClaim(t.id)}
                            disabled={claimingId === t.id}
                          >
                            {claimingId === t.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Hand className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            Ambil
                          </Button>
                        )}
                        <Button size="sm" variant="outline" asChild>
                          <Link href={`/tickets/${t.id}`}>Detail</Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </ResponsiveTableWrapper>

      {/* Pagination */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-muted-foreground">
        <p>
          Menampilkan{' '}
          <strong className="text-foreground">
            {totalCount === 0 ? 0 : (page - 1) * pageSize + 1}–
            {Math.min(page * pageSize, totalCount)}
          </strong>{' '}
          dari <strong className="text-foreground">{totalCount}</strong> tiket
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => updateParams({ page: String(page - 1) })}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Sebelumnya
          </Button>
          <span className="px-2 font-medium text-foreground">
            Hal {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => updateParams({ page: String(page + 1) })}
          >
            Berikutnya
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}
