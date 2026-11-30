import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { NotificationsClient } from '@/components/notifications/notifications-client';
import { createClient, getCurrentUserProfile } from '@/lib/supabase/server';
import type { NotificationItem } from '@/types/database';

export const metadata: Metadata = {
  title: 'Notifikasi',
};

export default async function NotificationsPage() {
  const profile = await getCurrentUserProfile();
  if (!profile) redirect('/login');

  const supabase = await createClient();
  const { data } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', profile.id)
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pusat Notifikasi</h1>
        <p className="text-sm text-muted-foreground">
          Riwayat pembaruan tiket, penugasan, komentar, dan peringatan SLA Anda.
        </p>
      </div>
      <NotificationsClient initialItems={(data as NotificationItem[] | null) ?? []} />
    </div>
  );
}
