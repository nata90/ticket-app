import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SlaSettingsClient } from '@/components/admin/sla-settings-client';
import { createClient, getCurrentUserProfile } from '@/lib/supabase/server';
import type { SlaPolicy } from '@/types/database';

export const metadata: Metadata = {
  title: 'Pengaturan SLA & Auto-Close',
};

export default async function AdminSlaPage() {
  const profile = await getCurrentUserProfile();
  if (!profile) redirect('/login');
  if (profile.role !== 'admin') redirect('/dashboard?error=forbidden');

  const supabase = await createClient();
  const [{ data: policies }, { data: setting }] = await Promise.all([
    supabase.from('sla_policies').select('*'),
    supabase.from('system_settings').select('value').eq('key', 'auto_close_days').single(),
  ]);

  const autoCloseDays = Number.parseInt(setting?.value ?? '3', 10) || 3;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pengaturan SLA &amp; Auto-Close</h1>
        <p className="text-sm text-muted-foreground">
          Atur target First Response Time (FRT), Resolution Time (RT), ambang peringatan, dan
          penutupan otomatis tiket Resolved.
        </p>
      </div>
      <SlaSettingsClient
        initialPolicies={(policies as SlaPolicy[] | null) ?? []}
        initialAutoCloseDays={autoCloseDays}
      />
    </div>
  );
}
