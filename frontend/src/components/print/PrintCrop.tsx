import React, { useEffect, useRef, useState } from 'react';
import { ARTWORK_SHEET_URL, PRINTS } from '../../data/prints';
import { getDomCropStyle } from '../../utils/galleryMath';

interface PrintCropProps {
  printId: number;
  className?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
}

export const PrintCrop = React.forwardRef<HTMLDivElement, PrintCropProps>(
  function PrintCrop({ printId, className = '', style, ariaLabel }, forwardedRef) {
    const print = PRINTS.find((p) => p.id === printId) ?? PRINTS[0];
    const hasStandaloneImage = Boolean(print.imageUrl);

    const localRef = useRef<HTMLDivElement | null>(null);
    const [cropCss, setCropCss] = useState<{
      backgroundSize: string;
      backgroundPosition: string;
    }>(() => getDomCropStyle(printId, 168, 224));

    const setRefs = (el: HTMLDivElement | null) => {
      localRef.current = el;
      if (typeof forwardedRef === 'function') {
        forwardedRef(el);
      } else if (forwardedRef) {
        forwardedRef.current = el;
      }
    };

    useEffect(() => {
      if (hasStandaloneImage) return;
      const el = localRef.current;
      if (!el) return;

      const update = () => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setCropCss(getDomCropStyle(printId, rect.width, rect.height));
        }
      };

      update();
      const ro = new ResizeObserver(update);
      ro.observe(el);
      window.addEventListener('resize', update);

      return () => {
        ro.disconnect();
        window.removeEventListener('resize', update);
      };
    }, [printId, hasStandaloneImage]);

    return (
      <div
        ref={setRefs}
        className={`print-crop ${className}`}
        role="img"
        aria-label={ariaLabel ?? `${print.title} — ${print.artist}`}
        style={{
          backgroundImage: `url("${hasStandaloneImage ? print.imageUrl : ARTWORK_SHEET_URL}")`,
          backgroundRepeat: 'no-repeat',
          backgroundColor: '#F6EAD8',
          backgroundSize: hasStandaloneImage ? 'cover' : cropCss.backgroundSize,
          backgroundPosition: hasStandaloneImage
            ? 'center'
            : cropCss.backgroundPosition,
          ...style,
        }}
      />
    );
  },
);
