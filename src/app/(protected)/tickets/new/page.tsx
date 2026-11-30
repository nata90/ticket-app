import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { DynamicTicketForm } from '@/components/tickets/dynamic-ticket-form';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/server';
import type {
  ApplicationItem,
  HardwareType,
  LocationItem,
  TicketSubcategory,
} from '@/types/database';

export const metadata: Metadata = {
  title: 'Buat Tiket Baru',
};

export default async function NewTicketPage() {
  const supabase = await createClient();

  const [{ data: applications }, { data: hardwareTypes }, { data: locations }, { data: subcategories }] =
    await Promise.all([
      supabase.from('applications').select('*').eq('is_active', true).order('name'),
      supabase.from('hardware_types').select('*').eq('is_active', true).order('name'),
      supabase.from('locations').select('*').eq('is_active', true).order('name'),
      supabase.from('ticket_subcategories').select('*').eq('is_active', true).order('name'),
    ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild aria-label="Kembali ke daftar tiket">
          <Link href="/tickets">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Buat Tiket Troubleshooting Baru</h1>
          <p className="text-sm text-muted-foreground">
            Laporkan kendala Aplikasi atau Hardware Anda ke tim IT internal.
          </p>
        </div>
      </div>

      <DynamicTicketForm
        applications={(applications as ApplicationItem[] | null) ?? []}
        hardwareTypes={(hardwareTypes as HardwareType[] | null) ?? []}
        locations={(locations as LocationItem[] | null) ?? []}
        subcategories={(subcategories as TicketSubcategory[] | null) ?? []}
      />
    </div>
  );
}
