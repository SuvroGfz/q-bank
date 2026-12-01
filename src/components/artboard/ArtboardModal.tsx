import React, { useEffect, useCallback } from 'react';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { ArtboardData } from '../../types';

// Lazy-load the Excalidraw viewer — only fetched when modal actually opens
const ExcalidrawViewer = React.lazy(() => import('./ExcalidrawViewer'));

interface ArtboardModalProps {
  open: boolean;
  onClose: () => void;
  data: ArtboardData;
  title?: string;
}

/**
 * Full-screen modal that renders an Excalidraw artboard in view-only mode.
 * - Close via × button, Escape key, or clicking the backdrop
 * - Locks page scroll completely so wheel/touch events stay inside the artboard
 * - Excalidraw bundle is lazy-loaded (only on first open)
 */
export const ArtboardModal: React.FC<ArtboardModalProps> = ({
  open,
  onClose,
  data,
  title,
}) => {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    },
    [onClose]
  );

  useEffect(() => {
    if (!open) return;

    document.addEventListener('keydown', handleKeyDown);
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [open, handleKeyDown]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Modal content */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            onWheel={(e) => e.stopPropagation()}
            className="relative w-[95vw] h-[90vh] max-w-6xl bg-card rounded-xl border border-border shadow-2xl overflow-hidden z-10 overscroll-contain flex flex-col"
          >
            {/* Header bar */}
            <div className="shrink-0 z-20 flex items-center justify-between px-4 py-3 bg-card/95 backdrop-blur-md border-b border-border">
              <h3 className="text-sm font-semibold text-foreground truncate">
                {title || 'Diagram'}
              </h3>
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                aria-label="Close artboard"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Excalidraw viewer */}
            <div className="flex-1 min-h-0 w-full relative overflow-hidden">
              <React.Suspense
                fallback={
                  <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                    Loading diagram...
                  </div>
                }
              >
                <ExcalidrawViewer data={data} className="w-full h-full" />
              </React.Suspense>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
