'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/actions/notifications';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useNavigationLoading } from '@/components/layout/navigation-loading';
import { cn, formatRelativeTimeId } from '@/lib/utils';
import type { NotificationItem } from '@/types/database';

interface NotificationBellProps {
  initialNotifications: NotificationItem[];
  initialUnreadCount: number;
}

export function NotificationBell({
  initialNotifications,
  initialUnreadCount,
}: NotificationBellProps) {
  const router = useRouter();
  const { startNavigation } = useNavigationLoading();
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<NotificationItem[]>(initialNotifications);
  const [unreadCount, setUnreadCount] = React.useState<number>(initialUnreadCount);
  const [isPending, startTransition] = React.useTransition();

  React.useEffect(() => {
    setItems(initialNotifications);
    setUnreadCount(initialUnreadCount);
  }, [initialNotifications, initialUnreadCount]);

  function handleItemClick(notif: NotificationItem) {
    setOpen(false);
    if (!notif.is_read) {
      setItems((prev) =>
        prev.map((item) => (item.id === notif.id ? { ...item, is_read: true } : item))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      startTransition(async () => {
        await markNotificationReadAction(notif.id);
      });
    }
    const targetHref = notif.ticket_id ? `/tickets/${notif.ticket_id}` : '/notifications';
    startNavigation(targetHref);
    router.push(targetHref);
  }

  function handleMarkAllRead() {
    startTransition(async () => {
      const res = await markAllNotificationsReadAction();
      if (res.success) {
        setItems((prev) => prev.map((item) => ({ ...item, is_read: true })));
        setUnreadCount(0);
        toast.success('Semua notifikasi ditandai sudah dibaca.');
      } else if (res.error) {
        toast.error(res.error);
      }
    });
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={`Notifikasi (${unreadCount} belum dibaca)`}
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 sm:w-96 p-0" align="end">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <p className="text-sm font-semibold">Notifikasi</p>
            <p className="text-xs text-muted-foreground">
              {unreadCount > 0 ? `${unreadCount} belum dibaca` : 'Semua sudah dibaca'}
            </p>
          </div>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              onClick={handleMarkAllRead}
              disabled={isPending}
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Tandai dibaca
            </Button>
          )}
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-border">
          {items.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              Belum ada notifikasi.
            </div>
          ) : (
            items.map((notif) => (
              <button
                key={notif.id}
                type="button"
                onClick={() => handleItemClick(notif)}
                className={cn(
                  'w-full px-4 py-3 text-left transition-colors hover:bg-secondary/60 cursor-pointer flex items-start gap-2.5',
                  !notif.is_read && 'bg-accent/40'
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                    notif.is_read ? 'bg-transparent' : 'bg-primary'
                  )}
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className={cn('text-sm leading-snug', !notif.is_read && 'font-semibold')}>
                    {notif.title}
                  </p>
                  <p className="text-xs text-muted-foreground line-clamp-2">{notif.message}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {formatRelativeTimeId(notif.created_at)}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="border-t border-border p-2">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-center text-xs"
            asChild
            onClick={() => setOpen(false)}
          >
            <Link
              href="/notifications"
              onNavigate={() => startNavigation('/notifications')}
            >
              Lihat semua notifikasi
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
