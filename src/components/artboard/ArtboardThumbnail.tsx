import React from 'react';
import { Image } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { ArtboardData } from '../../types';

interface ArtboardThumbnailProps {
  data: ArtboardData;
  onClick: () => void;
  className?: string;
}

/**
 * A small clickable thumbnail that hints at an artboard diagram.
 * Shows element count and a preview icon. Click opens the full modal.
 */
export const ArtboardThumbnail: React.FC<ArtboardThumbnailProps> = ({
  data,
  onClick,
  className,
}) => {
  const elementCount = data.elements?.length || 0;

  return (
    <button
      onClick={onClick}
      className={cn(
        'group relative flex items-center gap-3 w-full px-4 py-3',
        'rounded-lg border border-dashed border-primary/30',
        'bg-primary/5 hover:bg-primary/10 hover:border-primary/50',
        'transition-all duration-200 cursor-pointer',
        'focus:outline-none focus:ring-2 focus:ring-primary/50',
        className
      )}
      aria-label="View artboard diagram"
    >
      {/* Icon */}
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
        <Image className="h-5 w-5" />
      </div>

      {/* Text */}
      <div className="text-left min-w-0">
        <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
          📐 Artboard Diagram
        </p>
        <p className="text-xs text-muted-foreground">
          {elementCount} element{elementCount !== 1 ? 's' : ''} · Click to view
        </p>
      </div>

      {/* Hover hint */}
      <div className="ml-auto shrink-0 text-xs text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
        Open ↗
      </div>
    </button>
  );
};
