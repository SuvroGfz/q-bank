import React from 'react';
import { cn } from '../../lib/utils';

interface LoadingSkeletonProps {
  className?: string;
  lines?: number;
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({
  className,
  lines = 3,
}) => (
  <div className={cn('space-y-4 animate-pulse', className)}>
    {Array.from({ length: lines }).map((_, i) => (
      <div key={i} className="space-y-2">
        <div className="h-4 bg-muted rounded w-3/4" />
        <div className="h-3 bg-muted/60 rounded w-1/2" />
      </div>
    ))}
  </div>
);

export const CardSkeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div
    className={cn(
      'rounded-xl border border-border bg-card p-6 animate-pulse',
      className
    )}
  >
    <div className="h-5 bg-muted rounded w-2/3 mb-3" />
    <div className="h-3 bg-muted/60 rounded w-full mb-2" />
    <div className="h-3 bg-muted/60 rounded w-4/5" />
  </div>
);

export const PageSkeleton: React.FC = () => (
  <div className="space-y-6 animate-pulse">
    <div className="h-8 bg-muted rounded w-1/3" />
    <div className="h-4 bg-muted/60 rounded w-2/3" />
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {[1, 2, 3].map((i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
    <div className="space-y-3">
      {[1, 2, 3, 4].map((i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  </div>
);
