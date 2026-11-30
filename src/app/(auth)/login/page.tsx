import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth/login-form';

export const metadata: Metadata = {
  title: 'Masuk',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const initialError =
    params.error === 'account_inactive'
      ? 'Akun Anda sedang dinonaktifkan oleh Admin IT.'
      : undefined;

  return <LoginForm initialError={initialError} />;
}
