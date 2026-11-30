import type { Metadata } from 'next';
import { RegisterForm } from '@/components/auth/register-form';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import type { Department } from '@/types/database';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Daftar Akun',
};

export default async function RegisterPage() {
  let departments: Department[] = [];

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data } = await supabase
      .from('departments')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true });
    departments = (data as Department[] | null) ?? [];
  }

  return <RegisterForm departments={departments} />;
}
