import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ProfileForms } from '@/components/profile/profile-forms';
import { createClient, getCurrentUserProfile } from '@/lib/supabase/server';
import type { Department } from '@/types/database';

export const metadata: Metadata = {
  title: 'Profil & Password',
};

export default async function ProfilePage() {
  const profile = await getCurrentUserProfile();
  if (!profile) redirect('/login');

  const supabase = await createClient();
  const { data: departments } = await supabase
    .from('departments')
    .select('*')
    .eq('is_active', true)
    .order('name', { ascending: true });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Profil &amp; Pengaturan Akun</h1>
        <p className="text-sm text-muted-foreground">
          Kelola identitas akun dan keamanan password Anda.
        </p>
      </div>
      <ProfileForms
        profile={profile}
        departments={(departments as Department[] | null) ?? []}
      />
    </div>
  );
}
