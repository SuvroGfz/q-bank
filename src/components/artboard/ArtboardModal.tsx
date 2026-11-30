import React, { useEffect, useCallback } from 'react';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { ArtboardData } from '../../types';

// Lazy-load the Excalidraw viewer — only fetched when modal actually opens
const ExcalidrawViewer = React.lazy(
  () => import('./ExcalidrawViewer')
);

interface ArtboardModalProps {
  open: boolean;
  onClose: () => void;
  data: ArtboardData;
  title?: string;
}

/**
 * Full-screen modal that renders an Excalidraw artboard in view-only mode.
 * - Close via × button, Escape key, or clicking the backdrop
 * - Excalidraw bundle is lazy-loaded (only on first open)
 */
export const ArtboardModal: React.FC<ArtboardModalProps> = ({
  open,
  onClose,
  data,
  title,
}) => {
  // Close on Escape
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    },
    [onClose]
  );

  useEffect(() => {
    if (open) {
      document.addEventListener('keydown', handleKeyDown);
      // Prevent body scroll while modal is open
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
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
          className="fixed inset-0 z-50 flex items-center justify-center"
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
            className="relative w-[95vw] h-[90vh] max-w-6xl bg-card rounded-xl border border-border shadow-2xl overflow-hidden z-10"
          >
            {/* Header bar */}
            <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-4 py-3 bg-card/90 backdrop-blur-md border-b border-border">
              <h3 className="text-sm font-semibold text-foreground truncate">
                {title || '📐 Artboard Diagram'}
              </h3>
              <button
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                aria-label="Close artboard"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Excalidraw viewer */}
            <div className="w-full h-full pt-12">
              <React.Suspense
                fallback={
                  <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                    Loading diagram...
                  </div>
                }
              >
                <ExcalidrawViewer
                  data={data}
                  className="w-full h-full"
                />
              </React.Suspense>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
