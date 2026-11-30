import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getSupabaseEnv, isSupabaseConfigured } from './config';

const PUBLIC_AUTH_ROUTES = ['/login', '/register'];

export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Izinkan API cron & setup page melewati pengecekan session user
  if (pathname.startsWith('/api/cron') || pathname === '/setup') {
    return NextResponse.next({ request });
  }

  if (!isSupabaseConfigured()) {
    if (pathname !== '/setup') {
      const url = request.nextUrl.clone();
      url.pathname = '/setup';
      return NextResponse.redirect(url);
    }
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });
  const { url, anonKey } = getSupabaseEnv();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: CookieOptions }>) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isAuthRoute = PUBLIC_AUTH_ROUTES.some((route) => pathname.startsWith(route));

  if (!user && !isAuthRoute) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    if (pathname !== '/') {
      loginUrl.searchParams.set('next', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .single();

    if (profile && !profile.is_active) {
      await supabase.auth.signOut();
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.searchParams.set('error', 'account_inactive');
      return NextResponse.redirect(loginUrl);
    }

    if (isAuthRoute || pathname === '/') {
      const dashUrl = request.nextUrl.clone();
      dashUrl.pathname = '/dashboard';
      return NextResponse.redirect(dashUrl);
    }

    // Proteksi rute Admin (/admin/*)
    if (pathname.startsWith('/admin') && profile?.role !== 'admin') {
      const dashUrl = request.nextUrl.clone();
      dashUrl.pathname = '/dashboard';
      dashUrl.searchParams.set('error', 'forbidden');
      return NextResponse.redirect(dashUrl);
    }

    // Proteksi rute Canned Responses (hanya Technician & Admin)
    if (
      pathname.startsWith('/canned-responses') &&
      profile?.role !== 'technician' &&
      profile?.role !== 'admin'
    ) {
      const dashUrl = request.nextUrl.clone();
      dashUrl.pathname = '/dashboard';
      dashUrl.searchParams.set('error', 'forbidden');
      return NextResponse.redirect(dashUrl);
    }
  }

  return supabaseResponse;
}
