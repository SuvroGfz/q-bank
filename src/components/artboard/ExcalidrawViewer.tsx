import React, { useMemo, useState, useEffect } from 'react';
import '@excalidraw/excalidraw/index.css';
import type { ArtboardData } from '../../types';
import { normalizeArtboardElements, useIsDarkMode } from './artboardUtils';

interface ExcalidrawViewerProps {
  data: ArtboardData;
  className?: string;
}

type ExcalidrawModule = typeof import('@excalidraw/excalidraw');

const ExcalidrawViewer: React.FC<ExcalidrawViewerProps> = ({ data, className }) => {
  const isDark = useIsDarkMode();
  const [mod, setMod] = useState<ExcalidrawModule | null>(null);
  const [api, setApi] = useState<any>(null);

  useEffect(() => {
    let mounted = true;
    import('@excalidraw/excalidraw').then((m) => {
      if (mounted) setMod(m);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const initialData = useMemo(() => {
    if (!mod) return null;
    const elements = normalizeArtboardElements(data.elements || [], mod);
    return {
      elements,
      appState: {
        viewBackgroundColor: isDark ? '#121212' : '#ffffff',
        ...(data.appState || {}),
        viewModeEnabled: true,
        zenModeEnabled: true,
        gridModeEnabled: false,
      },
      files: (data.files || {}) as any,
      scrollToContent: true,
    };
  }, [mod, data, isDark]);

  // Center and fit the diagram once the Excalidraw API is ready
  useEffect(() => {
    if (api && initialData?.elements?.length) {
      const timer = setTimeout(() => {
        try {
          api.scrollToContent(initialData.elements, {
            fitToContent: true,
            animate: false,
          });
        } catch {
          // ignore if unmounted
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [api, initialData]);

  if (!mod || !initialData) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
        Loading diagram...
      </div>
    );
  }

  const { Excalidraw } = mod;

  return (
    <div
      className={className}
      style={{ width: '100%', height: '100%', position: 'relative' }}
    >
      <Excalidraw
        excalidrawAPI={(excalidrawApi) => setApi(excalidrawApi)}
        initialData={initialData}
        theme={isDark ? 'dark' : 'light'}
        viewModeEnabled={true}
        zenModeEnabled={true}
        gridModeEnabled={false}
        UIOptions={{
          canvasActions: {
            changeViewBackgroundColor: false,
            clearCanvas: false,
            export: false,
            loadScene: false,
            saveToActiveFile: false,
            toggleTheme: false,
          },
        }}
      />
    </div>
  );
};

export default ExcalidrawViewer;
