import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { CannedResponsesClient } from '@/components/tickets/canned-responses-client';
import { createClient, getCurrentUserProfile } from '@/lib/supabase/server';
import type { CannedResponse } from '@/types/database';

export const metadata: Metadata = {
  title: 'Canned Responses',
};

export default async function CannedResponsesPage() {
  const profile = await getCurrentUserProfile();
  if (!profile) redirect('/login');
  if (profile.role !== 'technician' && profile.role !== 'admin') {
    redirect('/dashboard?error=forbidden');
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from('canned_responses')
    .select('*')
    .order('is_global', { ascending: false })
    .order('title', { ascending: true });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Canned Responses (Template Balasan)</h1>
        <p className="text-sm text-muted-foreground">
          {profile.role === 'admin'
            ? 'Kelola template balasan global untuk seluruh tim IT dan template pribadi Anda.'
            : 'Kelola template balasan pribadi Anda serta gunakan template global dari Admin.'}
        </p>
      </div>
      <CannedResponsesClient
        profile={profile}
        items={(data as CannedResponse[] | null) ?? []}
      />
    </div>
  );
}
