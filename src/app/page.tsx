import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getCurrentUserProfile } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  if (!isSupabaseConfigured()) {
    redirect('/setup');
  }

  const profile = await getCurrentUserProfile();
  if (profile) {
    redirect('/dashboard');
  }

  redirect('/login');
}
