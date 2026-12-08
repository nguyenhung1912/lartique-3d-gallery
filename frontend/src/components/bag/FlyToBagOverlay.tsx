import React, { useEffect, useRef } from 'react';
import { FrameOptionId } from '../../data/prints';
import { PrintCrop } from '../print/PrintCrop';

export interface FlyToBagFlight {
  nonce: number;
  printId: number;
  frame: FrameOptionId;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

interface FlyToBagOverlayProps {
  flight: FlyToBagFlight | null;
  onLand: () => void;
}

const FLIGHT_DURATION_MS = 620;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function FlyToBagOverlay({ flight, onLand }: FlyToBagOverlayProps) {
  const flyerRef = useRef<HTMLDivElement | null>(null);
  const onLandRef = useRef(onLand);
  onLandRef.current = onLand;

  useEffect(() => {
    if (!flight) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      onLandRef.current();
      return;
    }

    const el = flyerRef.current;
    if (!el) {
      onLandRef.current();
      return;
    }

    // Parabolic arc control point lifted smoothly above the chord between artwork and bag icon
    const ctrlX = (flight.startX + flight.endX) * 0.52;
    const ctrlY = Math.min(flight.startY, flight.endY) - 125;

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const raw = Math.min(1, (now - startTime) / FLIGHT_DURATION_MS);
      const t = easeInOutCubic(raw);
      const inv = 1 - t;

      const x = inv * inv * flight.startX + 2 * inv * t * ctrlX + t * t * flight.endX;
      const y = inv * inv * flight.startY + 2 * inv * t * ctrlY + t * t * flight.endY;

      // Shrink gracefully from miniature framed print into the bag icon with a slight playful arc tilt
      const scale = 1 - 0.8 * t;
      const rotate = -8 + 16 * Math.sin(t * Math.PI);
      const opacity = raw < 0.82 ? 1 : Math.max(0, 1 - (raw - 0.82) / 0.18);

      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)}) rotate(${rotate.toFixed(2)}deg)`;
      el.style.opacity = opacity.toFixed(3);

      if (raw < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        onLandRef.current();
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [flight]);

  if (!flight) return null;

  const frameClass =
    flight.frame === 'Classic Frame'
      ? 'fly-to-bag-thumb fly-to-bag-classic'
      : flight.frame === 'Framed Canvas'
        ? 'fly-to-bag-thumb fly-to-bag-canvas'
        : 'fly-to-bag-thumb';

  return (
    <div
      key={flight.nonce}
      ref={flyerRef}
      className="fly-to-bag-item"
      aria-hidden="true"
      data-testid="fly-to-bag-item"
      style={{
        transform: `translate3d(${flight.startX}px, ${flight.startY}px, 0) translate(-50%, -50%)`,
      }}
    >
      <PrintCrop printId={flight.printId} className={frameClass} />
    </div>
  );
}
