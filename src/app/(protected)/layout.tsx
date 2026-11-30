import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { createClient, getCurrentUserProfile } from '@/lib/supabase/server';
import type { NotificationItem } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    redirect('/login');
  }

  if (!profile.is_active) {
    redirect('/login?error=account_inactive');
  }

  const supabase = await createClient();
  const [{ data: notifications }, { count: unreadCount }] = await Promise.all([
    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', profile.id)
      .eq('is_read', false),
  ]);

  return (
    <AppShell
      profile={profile}
      notifications={(notifications as NotificationItem[] | null) ?? []}
      unreadCount={unreadCount ?? 0}
    >
      {children}
    </AppShell>
  );
}
