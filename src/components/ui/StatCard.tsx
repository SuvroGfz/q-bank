import React from 'react';
import { LucideIcon } from 'lucide-react';
import { Card, CardContent } from './Card';
import { cn } from '../../lib/utils';

export interface StatCardProps {
  label: string;
  value: number | string;
  icon: LucideIcon;
  subtext?: string;
  color?: 'primary' | 'secondary' | 'accent' | 'default';
  loading?: boolean;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  icon: Icon,
  subtext,
  color = 'primary',
  loading = false,
  className,
}) => {
  const iconColors = {
    primary: 'bg-primary/10 text-primary ring-primary/20',
    secondary: 'bg-amber-500/10 text-amber-500 ring-amber-500/20',
    accent: 'bg-teal-500/10 text-teal-600 dark:text-teal-400 ring-teal-500/20',
    default: 'bg-muted text-foreground ring-border',
  };

  return (
    <Card
      aria-busy={loading || undefined}
      className={cn('relative overflow-hidden hover:shadow-md hover:-translate-y-0.5 transition-all', className)}
    >
      <CardContent className="p-5 pt-5 flex items-center justify-between gap-3">
        <div className="space-y-1 min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-medium text-muted-foreground">{label}</p>
          {loading ? (
            <>
              <div
                className="h-8 sm:h-9 w-16 rounded-md bg-muted animate-pulse"
                aria-hidden="true"
              />
              {subtext !== undefined && (
                <div
                  className="h-3.5 w-24 rounded bg-muted/70 animate-pulse mt-1"
                  aria-hidden="true"
                />
              )}
              <span className="sr-only">Loading {label}</span>
            </>
          ) : (
            <>
              <p className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">{value}</p>
              {subtext && <p className="text-xs text-muted-foreground">{subtext}</p>}
            </>
          )}
        </div>
        <div className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ring-1', iconColors[color])}>
          <Icon className="h-6 w-6" />
        </div>
      </CardContent>
    </Card>
  );
};
