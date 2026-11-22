import React, { forwardRef } from 'react';
import { CursorMode, SceneDebugState } from '../../types/index.js';

interface GalleryCanvasProps {
  cursorMode: CursorMode;
  introReady: boolean;
  debugScene?: SceneDebugState;
}

export const GalleryCanvas = forwardRef<HTMLDivElement, GalleryCanvasProps>(
  ({ cursorMode, introReady, debugScene }, ref) => {
    return (
      <main
        id="gallery"
        ref={ref}
        className={
          cursorMode === 'grabbing'
            ? 'cursor-grabbing'
            : cursorMode === 'pointer'
              ? 'cursor-pointer'
              : ''
        }
        data-mode={debugScene?.mode ?? 'intro'}
        data-theta={debugScene?.theta ?? 0.14}
        data-focused-print={debugScene?.focusedPrintId ?? ''}
        aria-label="Hành lang phòng trưng bày 3D uốn cong Zestwell"
      >
        <div id="veil" className={introReady ? 'is-cleared' : ''} />
      </main>
    );
  },
);

GalleryCanvas.displayName = 'GalleryCanvas';
