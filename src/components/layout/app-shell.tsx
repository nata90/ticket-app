'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  Clock,
  Database,
  Headphones,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareQuote,
  PlusCircle,
  Ticket,
  User,
  Users,
  X,
} from 'lucide-react';
import { logoutAction } from '@/actions/auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { NotificationBell } from '@/components/layout/notification-bell';
import {
  NavigationLoadingProvider,
  NavLinkLoadingIndicator,
  TopNavigationProgressBar,
  useNavigationLoading,
} from '@/components/layout/navigation-loading';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import {
  cn,
  getInitials,
  TEAM_SPECIALTY_LABELS,
  USER_ROLE_LABELS,
} from '@/lib/utils';
import type { NotificationItem, Profile } from '@/types/database';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Array<'requester' | 'technician' | 'admin'>;
  section: 'main' | 'it' | 'admin';
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
    roles: ['requester', 'technician', 'admin'],
    section: 'main',
  },
  {
    label: 'Daftar Tiket',
    href: '/tickets',
    icon: Ticket,
    roles: ['requester', 'technician', 'admin'],
    section: 'main',
  },
  {
    label: 'Buat Tiket Baru',
    href: '/tickets/new',
    icon: PlusCircle,
    roles: ['requester', 'technician', 'admin'],
    section: 'main',
  },
  {
    label: 'Notifikasi',
    href: '/notifications',
    icon: Bell,
    roles: ['requester', 'technician', 'admin'],
    section: 'main',
  },
  {
    label: 'Canned Responses',
    href: '/canned-responses',
    icon: MessageSquareQuote,
    roles: ['technician', 'admin'],
    section: 'it',
  },
  {
    label: 'Manajemen User',
    href: '/admin/users',
    icon: Users,
    roles: ['admin'],
    section: 'admin',
  },
  {
    label: 'Master Data',
    href: '/admin/master-data',
    icon: Database,
    roles: ['admin'],
    section: 'admin',
  },
  {
    label: 'Pengaturan SLA',
    href: '/admin/sla',
    icon: Clock,
    roles: ['admin'],
    section: 'admin',
  },
];

interface AppShellProps {
  profile: Profile;
  notifications: NotificationItem[];
  unreadCount: number;
  children: React.ReactNode;
}

export function AppShell(props: AppShellProps) {
  return (
    <NavigationLoadingProvider>
      <AppShellContent {...props} />
    </NavigationLoadingProvider>
  );
}

function AppShellContent({
  profile,
  notifications,
  unreadCount,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const { pendingHref, isPageLoading, isNavigating, startNavigation } =
    useNavigationLoading();

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(profile.role));
  const mainNav = visibleNav.filter((item) => item.section === 'main');
  const itNav = visibleNav.filter((item) => item.section === 'it');
  const adminNav = visibleNav.filter((item) => item.section === 'admin');

  function isActiveLink(href: string) {
    if (href === '/tickets') {
      return pathname === '/tickets' || (pathname.startsWith('/tickets/') && pathname !== '/tickets/new');
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function isItemLoading(href: string) {
    if (pendingHref === href) return true;
    return isPageLoading && isActiveLink(href);
  }

  const profileLoading = isItemLoading('/profile');
  const createTicketLoading = isItemLoading('/tickets/new');
  const isWaitingForRoute = pendingHref !== null && !isPageLoading;

  function renderNavGroup(title: string | null, items: NavItem[]) {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1">
        {title && (
          <p className="px-3 pt-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {title}
          </p>
        )}
        <ul className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            const active = isActiveLink(item.href);
            const loading = isItemLoading(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  aria-busy={loading || undefined}
                  onNavigate={() => {
                    startNavigation(item.href);
                    setMobileOpen(false);
                  }}
                  className={cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors border-l-2',
                    active
                      ? 'border-primary bg-accent text-accent-foreground font-semibold'
                      : loading
                        ? 'border-primary/60 bg-accent/60 text-accent-foreground font-medium'
                        : 'border-transparent text-muted-foreground hover:bg-secondary hover:text-foreground font-medium'
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                  <span className="ml-auto flex items-center gap-1.5 shrink-0">
                    {item.href === '/notifications' && unreadCount > 0 && (
                      <Badge variant="destructive" className="px-1.5 py-0 text-[10px]">
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </Badge>
                    )}
                    <NavLinkLoadingIndicator isLoading={loading} className="ml-0" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-border px-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
          <Headphones className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold leading-tight tracking-tight truncate">IT Helpdesk</p>
          <p className="text-[11px] text-muted-foreground truncate">Aplikasi & Hardware</p>
        </div>
      </div>

      <nav aria-label="Navigasi Utama" className="flex-1 overflow-y-auto px-3 py-4">
        {renderNavGroup(null, mainNav)}
        {renderNavGroup('Tim IT', itNav)}
        {renderNavGroup('Administrasi', adminNav)}
      </nav>

      <div className="border-t border-border p-3">
        <Link
          href="/profile"
          aria-busy={profileLoading || undefined}
          onNavigate={() => {
            startNavigation('/profile');
            setMobileOpen(false);
          }}
          className={cn(
            'flex items-center gap-2.5 rounded-lg p-2 transition-colors hover:bg-secondary',
            profileLoading && 'bg-accent/60'
          )}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
            {getInitials(profile.full_name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-foreground">{profile.full_name}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {USER_ROLE_LABELS[profile.role]}
              {profile.role === 'technician' && profile.team_specialty
                ? ` · ${TEAM_SPECIALTY_LABELS[profile.team_specialty]}`
                : ''}
            </p>
          </div>
          <NavLinkLoadingIndicator isLoading={profileLoading} />
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh flex bg-background">
      <TopNavigationProgressBar />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border bg-card z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-card border-r border-border shadow-xl flex flex-col">
            <div className="absolute right-3 top-3.5 z-10">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Tutup menu navigasi"
                onClick={() => setMobileOpen(false)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border bg-card/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Buka menu navigasi"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </Button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="outline" className="font-medium">
                {USER_ROLE_LABELS[profile.role]}
              </Badge>
              {profile.role === 'technician' && profile.team_specialty && (
                <Badge variant="info">{TEAM_SPECIALTY_LABELS[profile.team_specialty]}</Badge>
              )}
              {profile.department?.name && (
                <span className="truncate">{profile.department.name}</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button size="sm" asChild className="hidden sm:inline-flex">
              <Link
                href="/tickets/new"
                aria-busy={createTicketLoading || undefined}
                onNavigate={() => startNavigation('/tickets/new')}
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                Buat Tiket
                <NavLinkLoadingIndicator
                  isLoading={createTicketLoading}
                  className="ml-1 [--spinner-color:var(--primary-foreground)] [--track-color:color-mix(in_srgb,var(--primary-foreground)_30%,transparent)]"
                />
              </Link>
            </Button>

            <NotificationBell
              initialNotifications={notifications}
              initialUnreadCount={unreadCount}
            />

            <ThemeToggle />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-2 pl-1.5 pr-2"
                  aria-label="Menu akun pengguna"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                    {getInitials(profile.full_name)}
                  </span>
                  <span className="hidden md:inline max-w-[120px] truncate text-sm font-medium">
                    {profile.full_name}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <p className="text-sm font-semibold text-foreground truncate">
                    {profile.full_name}
                  </p>
                  <p className="text-xs font-normal text-muted-foreground truncate">
                    {profile.email}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link
                    href="/profile"
                    onNavigate={() => startNavigation('/profile')}
                  >
                    <User className="h-4 w-4" aria-hidden="true" />
                    Profil & Ubah Password
                    <NavLinkLoadingIndicator isLoading={profileLoading} />
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <form action={logoutAction}>
                  <button
                    type="submit"
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-destructive hover:bg-destructive/10 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Keluar
                  </button>
                </form>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main
          aria-busy={isNavigating || undefined}
          className={cn(
            'flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto transition-opacity duration-150',
            isWaitingForRoute && 'opacity-60 pointer-events-none'
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
