import * as React from 'react';
import { cn } from '@/lib/utils';

export type LoadingSpinnerSize = 'sm' | 'md' | 'lg';

interface LoadingSpinnerProps {
  size?: LoadingSpinnerSize;
  label?: string;
  className?: string;
  decorative?: boolean;
}

const SIZE_CLASSES: Record<LoadingSpinnerSize, string> = {
  sm: 'loading-spinner-sm',
  md: 'loading-spinner-md',
  lg: 'loading-spinner-lg',
};

export function LoadingSpinner({
  size = 'md',
  label = 'Memuat...',
  className,
  decorative = false,
}: LoadingSpinnerProps) {
  return (
    <progress
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      tabIndex={decorative ? -1 : undefined}
      className={cn('loading-spinner', SIZE_CLASSES[size], className)}
    />
  );
}
