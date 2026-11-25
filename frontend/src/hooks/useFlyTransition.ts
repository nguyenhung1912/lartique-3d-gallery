import { useCallback, useRef, useState } from 'react';
import { ARTWORK_SHEET_URL, PRINTS } from '../data/prints.js';
import { ProjectedRect } from '../scene/GalleryScene.js';
import { getDomCropStyle } from '../utils/galleryMath.js';

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useFlyTransition() {
  const [isFlying, setIsFlying] = useState(false);
  const [detailsShown, setDetailsShown] = useState(true);

  const heroFrameRef = useRef<HTMLDivElement | null>(null);
  const pageSectionRef = useRef<HTMLElement | null>(null);
  const detailsTimerRef = useRef<number | null>(null);
  const activeFlyerRef = useRef<HTMLDivElement | null>(null);

  const cleanupFlyer = useCallback(() => {
    if (detailsTimerRef.current !== null) {
      window.clearTimeout(detailsTimerRef.current);
      detailsTimerRef.current = null;
    }
    if (activeFlyerRef.current) {
      activeFlyerRef.current.remove();
      activeFlyerRef.current = null;
    }
  }, []);

  const startFlyTransition = useCallback(
    (printId: number, startRect?: ProjectedRect) => {
      cleanupFlyer();
      const reduced = prefersReducedMotion();

      const pageEl = pageSectionRef.current;
      if (pageEl) {
        pageEl.scrollTo({
          top: 0,
          behavior: reduced ? 'auto' : 'smooth',
        });
      }

      if (reduced || !startRect) {
        setIsFlying(false);
        setDetailsShown(true);
        return;
      }

      setIsFlying(true);
      setDetailsShown(false);

      // Schedule right column, meta row, and collection band reveal at 1000ms
      detailsTimerRef.current = window.setTimeout(() => {
        setDetailsShown(true);
        detailsTimerRef.current = null;
      }, 1000);

      // Wait one frame for #page layout so destination rect is accurate
      requestAnimationFrame(() => {
        const destEl = heroFrameRef.current;
        if (!destEl) {
          setIsFlying(false);
          return;
        }
        const destRect = destEl.getBoundingClientRect();
        if (destRect.width <= 0 || destRect.height <= 0) {
          setIsFlying(false);
          return;
        }

        const print = PRINTS.find((p) => p.id === printId);
        const hasStandaloneImage = Boolean(print?.imageUrl);
        const crop = getDomCropStyle(printId, destRect.width, destRect.height);
        const flyer = document.createElement('div');
        flyer.style.position = 'fixed';
        flyer.style.left = `${destRect.left}px`;
        flyer.style.top = `${destRect.top}px`;
        flyer.style.width = `${destRect.width}px`;
        flyer.style.height = `${destRect.height}px`;
        flyer.style.zIndex = '35';
        flyer.style.pointerEvents = 'none';
        flyer.style.backgroundImage = `url("${hasStandaloneImage ? print!.imageUrl : ARTWORK_SHEET_URL}")`;
        flyer.style.backgroundRepeat = 'no-repeat';
        flyer.style.backgroundSize = hasStandaloneImage
          ? 'cover'
          : crop.backgroundSize;
        flyer.style.backgroundPosition = hasStandaloneImage
          ? 'center'
          : crop.backgroundPosition;
        flyer.style.backgroundColor = '#F6EAD8';
        flyer.style.willChange = 'transform';
        document.body.appendChild(flyer);
        activeFlyerRef.current = flyer;

        const dx =
          startRect.left +
          startRect.width / 2 -
          (destRect.left + destRect.width / 2);
        const dy =
          startRect.top +
          startRect.height / 2 -
          (destRect.top + destRect.height / 2);
        const sx = startRect.width / destRect.width;
        const sy = startRect.height / destRect.height;

        const anim = flyer.animate(
          [
            { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
            { transform: 'translate(0px, 0px) scale(1, 1)' },
          ],
          {
            duration: 300,
            easing: 'cubic-bezier(0.25, 0.75, 0.25, 1)',
            fill: 'forwards',
          },
        );

        const finish = () => {
          if (activeFlyerRef.current === flyer) {
            flyer.remove();
            activeFlyerRef.current = null;
          }
          setIsFlying(false);
        };
        anim.onfinish = finish;
        anim.oncancel = finish;
      });
    },
    [cleanupFlyer],
  );

  return {
    isFlying,
    setIsFlying,
    detailsShown,
    setDetailsShown,
    heroFrameRef,
    pageSectionRef,
    startFlyTransition,
    cleanupFlyer,
  };
}
