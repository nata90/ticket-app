import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { MasterDataClient } from '@/components/admin/master-data-client';
import { createClient, getCurrentUserProfile } from '@/lib/supabase/server';
import type {
  ApplicationItem,
  Department,
  HardwareType,
  LocationItem,
  TicketSubcategory,
} from '@/types/database';

export const metadata: Metadata = {
  title: 'Master Data',
};

export default async function AdminMasterDataPage() {
  const profile = await getCurrentUserProfile();
  if (!profile) redirect('/login');
  if (profile.role !== 'admin') redirect('/dashboard?error=forbidden');

  const supabase = await createClient();
  const [
    { data: applications },
    { data: hardwareTypes },
    { data: subcategories },
    { data: locations },
    { data: departments },
  ] = await Promise.all([
    supabase.from('applications').select('*').order('name'),
    supabase.from('hardware_types').select('*').order('name'),
    supabase.from('ticket_subcategories').select('*').order('ticket_type').order('name'),
    supabase.from('locations').select('*').order('name'),
    supabase.from('departments').select('*').order('name'),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Manajemen Master Data</h1>
        <p className="text-sm text-muted-foreground">
          Kelola daftar Aplikasi, Jenis Hardware, Sub-Kategori Tiket, Lokasi, dan Departemen.
        </p>
      </div>
      <MasterDataClient
        applications={(applications as ApplicationItem[] | null) ?? []}
        hardwareTypes={(hardwareTypes as HardwareType[] | null) ?? []}
        subcategories={(subcategories as TicketSubcategory[] | null) ?? []}
        locations={(locations as LocationItem[] | null) ?? []}
        departments={(departments as Department[] | null) ?? []}
      />
    </div>
  );
}
