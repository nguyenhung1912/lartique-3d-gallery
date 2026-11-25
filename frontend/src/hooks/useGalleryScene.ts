import { useEffect, useRef, useState } from 'react';
import {
  FocusedPlaqueState,
  GallerySceneController,
  PillState,
  ProjectedRect,
} from '../scene/GalleryScene.js';
import { CursorMode, SceneDebugState } from '../types/index.js';

interface UseGallerySceneProps {
  onOpenPrint: (printId: number, startRect?: ProjectedRect) => void;
  onFocusChange: (id: number | null) => void;
  onPillChange: (pill: PillState) => void;
  onCursorChange: (cursor: CursorMode) => void;
  activeView: string;
  isAnyModalOpen: boolean;
  onStepBackToGallery?: () => void;
  onToggleSearch?: () => void;
  onCloseModals?: () => void;
}

export function useGalleryScene({
  onOpenPrint,
  onFocusChange,
  onPillChange,
  onCursorChange,
  activeView,
  isAnyModalOpen,
  onStepBackToGallery,
  onToggleSearch,
  onCloseModals,
}: UseGallerySceneProps) {
  const galleryContainerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<GallerySceneController | null>(null);

  const [introReady, setIntroReady] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [focusedPlaque, setFocusedPlaque] =
    useState<FocusedPlaqueState | null>(null);
  const debugSceneRef = useRef<SceneDebugState>({
    mode: 'intro',
    theta: 0.14,
    focusedPrintId: null,
  });

  const callbacksRef = useRef({
    onOpenPrint,
    onFocusChange,
    onPillChange,
    onCursorChange,
  });
  callbacksRef.current = {
    onOpenPrint,
    onFocusChange,
    onPillChange,
    onCursorChange,
  };

  // Mount Three.js Curved Gallery Scene ONCE
  useEffect(() => {
    const container = galleryContainerRef.current;
    if (!container) return;

    let textureLoaded = false;
    let fontsLoaded = false;
    let started = false;
    const autostart =
      new URLSearchParams(window.location.search).get('autostart') === '1';

    const tryStartIntro = () => {
      if (started) return;
      if (autostart || (textureLoaded && fontsLoaded)) {
        started = true;
        setIntroReady(true);
        sceneRef.current?.startIntro(autostart);
      }
    };

    let controller: GallerySceneController | null = null;
    try {
      controller = new GallerySceneController(container, {
        onFocusChange: (id) => {
          callbacksRef.current.onFocusChange(id);
        },
        onFocusedPlaqueChange: (plaque) => {
          setFocusedPlaque(plaque);
        },
        onOpenPrint: (id, rect) => {
          callbacksRef.current.onOpenPrint(id, rect);
        },
        onPillChange: (nextPill) => {
          callbacksRef.current.onPillChange(nextPill);
        },
        onCursorChange: (nextCursor) => {
          callbacksRef.current.onCursorChange(nextCursor);
        },
        onTextureReady: () => {
          textureLoaded = true;
          tryStartIntro();
        },
        onContextLostChange: (lost) => {
          setWebglUnavailable(lost);
        },
        onDebugStateChange: (dbg) => {
          debugSceneRef.current = dbg;
        },
      });
      sceneRef.current = controller;
      setWebglUnavailable(false);
    } catch (err) {
      console.warn(
        'WebGL gallery could not initialize; keeping 2D navigation & shop available:',
        err,
      );
      setWebglUnavailable(true);
      textureLoaded = true;
      fontsLoaded = true;
      started = true;
      setIntroReady(true);
    }

    if (autostart) {
      tryStartIntro();
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        fontsLoaded = true;
        tryStartIntro();
      });
    } else {
      fontsLoaded = true;
      tryStartIntro();
    }

    // 4-second failsafe per spec Section 8
    const failsafe = window.setTimeout(() => {
      textureLoaded = true;
      fontsLoaded = true;
      tryStartIntro();
    }, 4000);

    return () => {
      window.clearTimeout(failsafe);
      controller?.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Global keyboard shortcuts (Arrows, Escape, Cmd/Ctrl+K)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onToggleSearch?.();
        return;
      }

      if (e.key === 'Escape') {
        if (isAnyModalOpen) {
          onCloseModals?.();
          return;
        }
        if (activeView !== 'gallery') {
          onStepBackToGallery?.();
          return;
        }
        sceneRef.current?.stepBack();
        return;
      }

      // Skip arrow shortcuts while modals/overlays are open
      if (isAnyModalOpen || activeView !== 'gallery') {
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        sceneRef.current?.step(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        sceneRef.current?.step(-1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeView,
    isAnyModalOpen,
    onCloseModals,
    onStepBackToGallery,
    onToggleSearch,
  ]);

  return {
    galleryContainerRef,
    sceneRef,
    introReady,
    webglUnavailable,
    focusedPlaque,
    debugScene: debugSceneRef.current,
    step: (dir: 1 | -1) => sceneRef.current?.step(dir),
    stepBack: () => sceneRef.current?.stepBack(),
    returnToPrintAndFocus: (id: number) =>
      sceneRef.current?.returnToPrintAndFocus(id),
    setOverlayOpen: (open: boolean) => sceneRef.current?.setOverlayOpen(open),
  };
}
