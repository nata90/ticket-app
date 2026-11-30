import Link from 'next/link';
import { CheckCircle2, Database, Headphones, KeyRound, Terminal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export default function SetupPage() {
  const configured = isSupabaseConfigured();

  return (
    <div className="min-h-dvh flex items-center justify-center bg-background p-4 sm:p-6">
      <div className="w-full max-w-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Headphones className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              Konfigurasi Awal — IT Helpdesk Ticketing
            </h1>
            <p className="text-sm text-muted-foreground">
              Hubungkan proyek Next.js ini ke database Supabase Anda.
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
              1. Konfigurasi Environment Variables
            </CardTitle>
            <CardDescription>
              Salin file <code>.env.example</code> menjadi <code>.env.local</code> dan isi kredensial
              Supabase Project Anda.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <pre className="overflow-x-auto rounded-lg bg-secondary p-3.5 text-xs leading-relaxed">
{`NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci... # opsional untuk /api/cron
CRON_SECRET=rahasia-panjang-untuk-cron`}
            </pre>
            {configured ? (
              <p className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-medium">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Variabel Supabase sudah terdeteksi!
              </p>
            ) : (
              <p className="text-amber-700 dark:text-amber-300 text-xs">
                Status saat ini: <code>NEXT_PUBLIC_SUPABASE_URL</code> atau{' '}
                <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> belum diisi.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-primary" aria-hidden="true" />
              2. Jalankan Migrasi SQL & Seed Master Data
            </CardTitle>
            <CardDescription>
              Jalankan file migrasi berikut secara berurutan di Supabase SQL Editor atau via Supabase CLI:
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <ol className="list-decimal pl-5 space-y-1.5 text-muted-foreground">
              <li>
                <code className="text-foreground">supabase/migrations/0001_initial_schema.sql</code>{' '}
                — Skema tabel, trigger penomoran tiket, RPC atomik, fungsi SLA & Auto-Close.
              </li>
              <li>
                <code className="text-foreground">supabase/migrations/0002_rls_policies.sql</code>{' '}
                — Seluruh kebijakan keamanan Row Level Security (RLS) per role.
              </li>
              <li>
                <code className="text-foreground">supabase/migrations/0003_seed_data.sql</code>{' '}
                — Master Data default & kebijakan SLA default.
              </li>
              <li>
                <code className="text-foreground">supabase/migrations/0004_pg_cron.sql</code>{' '}
                — (Opsional) Jadwal otomatis <code>pg_cron</code> untuk SLA & Auto-Close.
              </li>
            </ol>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-primary" aria-hidden="true" />
              3. Promosikan Admin Pertama
            </CardTitle>
            <CardDescription>
              Daftar akun pertama melalui <code>/register</code>, lalu jalankan query berikut di SQL
              Editor Supabase:
            </CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto rounded-lg bg-secondary p-3.5 text-xs">
{`UPDATE public.profiles
SET role = 'admin', team_specialty = 'both'
WHERE email = 'admin@perusahaan.com';`}
            </pre>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button asChild>
            <Link href="/login">Lanjut ke Halaman Login</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
