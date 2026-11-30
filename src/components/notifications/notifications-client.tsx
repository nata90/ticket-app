'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, ExternalLink, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/actions/notifications';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn, formatDateTimeId, formatRelativeTimeId } from '@/lib/utils';
import type { NotificationItem } from '@/types/database';

interface NotificationsClientProps {
  initialItems: NotificationItem[];
}

const TYPE_LABELS: Record<string, { label: string; variant: 'default' | 'info' | 'warning' | 'destructive' | 'success' }> = {
  ticket_created: { label: 'Tiket Baru', variant: 'info' },
  assigned: { label: 'Penugasan', variant: 'default' },
  comment: { label: 'Komentar', variant: 'success' },
  status_changed: { label: 'Status', variant: 'info' },
  sla_warning: { label: 'SLA Warning', variant: 'warning' },
  sla_breach: { label: 'SLA Breach', variant: 'destructive' },
};

export function NotificationsClient({ initialItems }: NotificationsClientProps) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [filter, setFilter] = React.useState<'all' | 'unread'>('all');
  const [markingAll, setMarkingAll] = React.useState(false);

  const unreadCount = items.filter((n) => !n.is_read).length;
  const visible = filter === 'unread' ? items.filter((n) => !n.is_read) : items;

  async function handleClick(notif: NotificationItem) {
    if (!notif.is_read) {
      setItems((prev) =>
        prev.map((i) => (i.id === notif.id ? { ...i, is_read: true } : i))
      );
      await markNotificationReadAction(notif.id);
    }
    if (notif.ticket_id) {
      router.push(`/tickets/${notif.ticket_id}`);
    }
  }

  async function handleMarkAll() {
    setMarkingAll(true);
    const res = await markAllNotificationsReadAction();
    setMarkingAll(false);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal memperbarui notifikasi.');
      return;
    }
    setItems((prev) => prev.map((i) => ({ ...i, is_read: true })));
    toast.success('Semua notifikasi ditandai sudah dibaca.');
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-secondary p-1 text-sm">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={cn(
              'rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer',
              filter === 'all'
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Semua ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={cn(
              'rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer',
              filter === 'unread'
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Belum Dibaca ({unreadCount})
          </button>
        </div>

        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={handleMarkAll} disabled={markingAll}>
            {markingAll ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
            )}
            Tandai Semua Sudah Dibaca
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0 divide-y divide-border">
          {visible.length === 0 ? (
            <div className="p-10 text-center space-y-2 text-muted-foreground">
              <Bell className="mx-auto h-8 w-8 opacity-40" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">
                {filter === 'unread' ? 'Tidak ada notifikasi belum dibaca.' : 'Belum ada notifikasi.'}
              </p>
            </div>
          ) : (
            visible.map((notif) => {
              const meta = TYPE_LABELS[notif.type] ?? {
                label: notif.type,
                variant: 'default' as const,
              };
              return (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => handleClick(notif)}
                  className={cn(
                    'w-full p-4 text-left transition-colors hover:bg-secondary/50 cursor-pointer flex items-start gap-3',
                    !notif.is_read && 'bg-accent/35'
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'mt-2 h-2.5 w-2.5 shrink-0 rounded-full',
                      notif.is_read ? 'bg-transparent' : 'bg-primary'
                    )}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                      <p className={cn('text-sm', !notif.is_read && 'font-semibold')}>
                        {notif.title}
                      </p>
                    </div>
                    <p className="text-sm text-muted-foreground">{notif.message}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatRelativeTimeId(notif.created_at)} · {formatDateTimeId(notif.created_at)}
                    </p>
                  </div>
                  {notif.ticket_id && (
                    <ExternalLink
                      className="mt-1 h-4 w-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
