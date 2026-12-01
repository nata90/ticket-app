'use client';

import * as React from 'react';
import { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { cn } from '@/lib/utils';

interface NavigationLoadingContextValue {
  pendingHref: string | null;
  isPageLoading: boolean;
  isNavigating: boolean;
  startNavigation: (href: string) => void;
  registerPageLoading: () => () => void;
  setLinkPending: (pending: boolean) => void;
}

const noop = () => {};
const noopCleanup = () => noop;

const NavigationLoadingContext = React.createContext<NavigationLoadingContextValue>({
  pendingHref: null,
  isPageLoading: false,
  isNavigating: false,
  startNavigation: noop,
  registerPageLoading: noopCleanup,
  setLinkPending: noop,
});

function normalizePathname(href: string): string {
  const withoutHash = href.split('#')[0] ?? href;
  const withoutQuery = withoutHash.split('?')[0] ?? withoutHash;
  if (withoutQuery.length > 1 && withoutQuery.endsWith('/')) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery || '/';
}

export function NavigationLoadingProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [pendingHref, setPendingHref] = React.useState<string | null>(null);
  const [pageLoadingCount, setPageLoadingCount] = React.useState(0);
  const [pendingLinkCount, setPendingLinkCount] = React.useState(0);
  const prevPendingLinkCountRef = React.useRef(0);

  React.useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  React.useEffect(() => {
    if (prevPendingLinkCountRef.current > 0 && pendingLinkCount === 0) {
      setPendingHref(null);
    }
    prevPendingLinkCountRef.current = pendingLinkCount;
  }, [pendingLinkCount]);

  React.useEffect(() => {
    if (!pendingHref) return;
    const timeoutId = window.setTimeout(() => {
      setPendingHref(null);
    }, 12_000);
    return () => window.clearTimeout(timeoutId);
  }, [pendingHref]);

  const startNavigation = React.useCallback(
    (href: string) => {
      const targetPath = normalizePathname(href);
      const currentPath = normalizePathname(pathname);
      if (targetPath === currentPath) return;
      setPendingHref(targetPath);
    },
    [pathname]
  );

  const registerPageLoading = React.useCallback(() => {
    setPageLoadingCount((count) => count + 1);
    return () => {
      setPageLoadingCount((count) => Math.max(0, count - 1));
    };
  }, []);

  const setLinkPending = React.useCallback((pending: boolean) => {
    setPendingLinkCount((count) => Math.max(0, count + (pending ? 1 : -1)));
  }, []);

  const isPageLoading = pageLoadingCount > 0;
  const isNavigating = pendingHref !== null || pendingLinkCount > 0 || isPageLoading;

  const value = React.useMemo<NavigationLoadingContextValue>(
    () => ({
      pendingHref,
      isPageLoading,
      isNavigating,
      startNavigation,
      registerPageLoading,
      setLinkPending,
    }),
    [pendingHref, isPageLoading, isNavigating, startNavigation, registerPageLoading, setLinkPending]
  );

  return (
    <NavigationLoadingContext.Provider value={value}>
      {children}
    </NavigationLoadingContext.Provider>
  );
}

export function useNavigationLoading() {
  return React.useContext(NavigationLoadingContext);
}

export function TopNavigationProgressBar() {
  const { isNavigating } = useNavigationLoading();

  if (!isNavigating) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat halaman"
      className="nav-loading-bar-track"
    >
      <div className="nav-loading-bar-indicator" aria-hidden="true" />
      <span className="sr-only">Memuat halaman...</span>
    </div>
  );
}

interface NavLinkLoadingIndicatorProps {
  isLoading: boolean;
  className?: string;
}

export function NavLinkLoadingIndicator({
  isLoading,
  className,
}: NavLinkLoadingIndicatorProps) {
  const { pending } = useLinkStatus();
  const { setLinkPending } = useNavigationLoading();

  React.useEffect(() => {
    if (!pending) return;
    setLinkPending(true);
    return () => setLinkPending(false);
  }, [pending, setLinkPending]);

  if (!pending && !isLoading) return null;

  return (
    <LoadingSpinner
      size="sm"
      decorative
      className={cn('ml-auto', className)}
    />
  );
}
