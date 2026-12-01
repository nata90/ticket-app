'use client';

import * as React from 'react';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { useNavigationLoading } from '@/components/layout/navigation-loading';

interface PageLoadingProps {
  title?: string;
  description?: string;
}

export function PageLoading({
  title = 'Memuat halaman...',
  description = 'Mohon tunggu sebentar, sedang mengambil data terbaru.',
}: PageLoadingProps) {
  const { registerPageLoading } = useNavigationLoading();

  React.useEffect(() => {
    return registerPageLoading();
  }, [registerPageLoading]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="space-y-6"
    >
      {/* Centered loading status banner */}
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border bg-card px-6 py-10 text-center shadow-xs">
        <LoadingSpinner size="lg" label={title} />
        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">{title}</p>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>

      {/* Subtle layout skeleton */}
      <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="rounded-xl border border-border bg-card p-5 space-y-3"
          >
            <div className="h-3.5 w-24 rounded-md bg-muted motion-safe:animate-pulse" />
            <div className="h-7 w-16 rounded-md bg-muted motion-safe:animate-pulse" />
            <div className="h-3 w-32 rounded-md bg-muted/70 motion-safe:animate-pulse" />
          </div>
        ))}
      </div>

      <div
        aria-hidden="true"
        className="rounded-xl border border-border bg-card p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="h-5 w-44 rounded-md bg-muted motion-safe:animate-pulse" />
          <div className="h-8 w-28 rounded-md bg-muted motion-safe:animate-pulse" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-11 w-full rounded-lg bg-muted/60 motion-safe:animate-pulse"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
