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

export function isServiceRoleConfigured(): boolean {
  const { url } = getSupabaseEnv();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';
  return (
    url.length > 0 &&
    !url.includes('your-project-ref') &&
    serviceKey.length > 0 &&
    !serviceKey.includes('your-supabase-service-role-key')
  );
}
