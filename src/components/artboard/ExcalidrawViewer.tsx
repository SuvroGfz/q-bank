import React from 'react';
import type { ArtboardData } from '../../types';

/**
 * Lazy-loaded Excalidraw wrapper — renders artboard data in view-only mode.
 * This component is meant to be loaded via React.lazy() so the ~500KB
 * Excalidraw bundle is only fetched when a user actually opens an artboard.
 */

// Dynamic import of Excalidraw
const ExcalidrawComponent = React.lazy(async () => {
  const mod = await import('@excalidraw/excalidraw');
  return { default: mod.Excalidraw };
});

interface ExcalidrawViewerProps {
  data: ArtboardData;
  className?: string;
}

const ExcalidrawViewer: React.FC<ExcalidrawViewerProps> = ({ data, className }) => {
  return (
    <div className={className} style={{ width: '100%', height: '100%' }}>
      <React.Suspense
        fallback={
          <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
            Loading diagram...
          </div>
        }
      >
        <ExcalidrawComponent
          initialData={{
            elements: data.elements as any,
            appState: {
              viewBackgroundColor: 'transparent',
              ...(data.appState || {}),
              viewModeEnabled: true,
              zenModeEnabled: true,
              gridModeEnabled: false,
            },
            files: data.files as any,
          }}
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
      </React.Suspense>
    </div>
  );
};

export default ExcalidrawViewer;
