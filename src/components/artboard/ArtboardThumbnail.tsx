import React, { useEffect, useRef, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { ArtboardData } from '../../types';
import { normalizeArtboardElements, useIsDarkMode } from './artboardUtils';

interface ArtboardThumbnailProps {
  data: ArtboardData;
  onClick: () => void;
  className?: string;
}

/**
 * Renders an actual SVG preview of the Excalidraw diagram inline in the question card
 * (similar to an image in a social post). Clicking it opens the interactive modal.
 */
export const ArtboardThumbnail: React.FC<ArtboardThumbnailProps> = ({
  data,
  onClick,
  className,
}) => {
  const isDark = useIsDarkMode();
  const svgContainerRef = useRef<HTMLDivElement>(null);
  const hasRenderedRef = useRef(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;

    async function renderPreview() {
      if (!data.elements || data.elements.length === 0) {
        setStatus('error');
        return;
      }

      try {
        const mod = await import('@excalidraw/excalidraw');
        if (cancelled) return;

        const elements = normalizeArtboardElements(data.elements, mod);
        const svg = await mod.exportToSvg({
          elements,
          appState: {
            exportBackground: false,
            exportWithDarkMode: isDark,
            viewBackgroundColor: 'transparent',
            ...(data.appState || {}),
          },
          files: (data.files || {}) as any,
          exportPadding: 16,
        });

        if (cancelled || !svgContainerRef.current) return;

        svg.style.maxWidth = '100%';
        svg.style.width = 'auto';
        svg.style.height = 'auto';
        svg.style.maxHeight = '320px';
        svg.style.display = 'block';

        svgContainerRef.current.replaceChildren(svg);
        hasRenderedRef.current = true;
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    }

    if (!hasRenderedRef.current) {
      setStatus('loading');
    }
    renderPreview();

    return () => {
      cancelled = true;
    };
  }, [data, isDark]);

  return (
    <button
      type="button"
      onClick={onClick}
      data-artboard-loading={status === 'loading' ? 'true' : 'false'}
      className={cn(
        'group relative w-full overflow-hidden rounded-xl border border-border',
        'bg-white/90 dark:bg-zinc-900/70 hover:border-primary/50 hover:shadow-md',
        'transition-all duration-200 cursor-pointer text-left',
        'focus:outline-none focus:ring-2 focus:ring-primary/50',
        className
      )}
      aria-label="Open interactive diagram"
    >
      {/* Loading skeleton while SVG is generated */}
      {status === 'loading' && (
        <div className="h-44 w-full animate-pulse bg-muted/50 flex items-center justify-center text-xs text-muted-foreground">
          Rendering diagram…
        </div>
      )}

      {/* Error fallback */}
      {status === 'error' && (
        <div className="h-28 w-full flex items-center justify-center text-xs text-muted-foreground bg-muted/30">
          Click to view diagram ({data.elements?.length || 0} elements)
        </div>
      )}

      {/* Actual SVG diagram preview */}
      <div
        ref={svgContainerRef}
        className={cn(
          'w-full flex items-center justify-center p-3 sm:p-4',
          status !== 'ready' && 'hidden'
        )}
      />

      {/* Subtle expand pill in corner */}
      <div className="no-print absolute bottom-2.5 right-2.5 flex items-center gap-1.5 rounded-full bg-background/85 backdrop-blur-sm border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground shadow-sm group-hover:text-primary group-hover:border-primary/40 transition-colors">
        <Maximize2 className="h-3 w-3" />
        <span>Expand</span>
      </div>
    </button>
  );
};
