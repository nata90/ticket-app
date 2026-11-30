import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { UsersManagementClient } from '@/components/admin/users-management-client';
import { createClient, getCurrentUserProfile } from '@/lib/supabase/server';
import type { Department, Profile } from '@/types/database';

export const metadata: Metadata = {
  title: 'Manajemen Pengguna',
};

export default async function AdminUsersPage() {
  const profile = await getCurrentUserProfile();
  if (!profile) redirect('/login');
  if (profile.role !== 'admin') redirect('/dashboard?error=forbidden');

  const supabase = await createClient();
  const [{ data: users }, { data: departments }] = await Promise.all([
    supabase
      .from('profiles')
      .select('*, department:departments(id, name)')
      .order('created_at', { ascending: false }),
    supabase.from('departments').select('*').order('name', { ascending: true }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Manajemen Pengguna &amp; Role</h1>
        <p className="text-sm text-muted-foreground">
          Promosikan karyawan menjadi Teknisi, tetapkan spesialisasi tim (Aplikasi / Hardware /
          Keduanya), atau nonaktifkan akun.
        </p>
      </div>
      <UsersManagementClient
        currentAdminId={profile.id}
        users={(users as Profile[] | null) ?? []}
        departments={(departments as Department[] | null) ?? []}
      />
    </div>
  );
}
