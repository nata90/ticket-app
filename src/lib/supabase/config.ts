export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
  return {
    url: url.trim(),
    anonKey: anonKey.trim(),
  };
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabaseEnv();
  return (
    url.length > 0 &&
    anonKey.length > 0 &&
    !url.includes('your-project-ref') &&
    !anonKey.includes('your-supabase-anon-key')
  );
}
