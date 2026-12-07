import React, { useEffect, useState } from 'react';
import { FRAME_OPTIONS, FrameOptionId, PRINTS, PrintItem, SizeOption } from '../../data/prints';
import { PrintCrop } from '../print/PrintCrop';

export interface BagToastData {
  nonce: number;
  printId: number;
  frame: FrameOptionId;
  size: SizeOption;
  quantity: number;
}

interface BagToastProps {
  toast: BagToastData | null;
  prints?: readonly PrintItem[];
  onDismiss: () => void;
  onOpenBag: () => void;
}

export function BagToast({
  toast,
  prints = PRINTS,
  onDismiss,
  onOpenBag,
}: BagToastProps) {
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!toast) return;
    setClosing(false);
    const fadeTimer = window.setTimeout(() => setClosing(true), 2900);
    const dismissTimer = window.setTimeout(() => onDismiss(), 3250);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(dismissTimer);
    };
  }, [toast, onDismiss]);

  if (!toast) return null;

  const print = prints.find((p) => p.id === toast.printId) ?? PRINTS[toast.printId] ?? PRINTS[0];
  const frameLabel =
    FRAME_OPTIONS.find((f) => f.id === toast.frame)?.label ?? FRAME_OPTIONS[0].label;
  const thumbFrameClass =
    toast.frame === 'Classic Frame'
      ? 'bag-toast-thumb bag-toast-thumb-classic'
      : toast.frame === 'Framed Canvas'
        ? 'bag-toast-thumb bag-toast-thumb-canvas'
        : 'bag-toast-thumb';

  return (
    <div
      key={toast.nonce}
      className={`bag-toast ${closing ? 'is-closing' : ''}`}
      role="status"
      aria-live="polite"
      data-testid="bag-toast"
    >
      <div className="bag-toast-thumb-wrap">
        <PrintCrop printId={print.id} className={thumbFrameClass} />
      </div>
      <div className="bag-toast-body">
        <div className="bag-toast-kicker">ĐÃ THÊM VÀO GIỎ HÀNG</div>
        <div className="bag-toast-title">{print.title}</div>
        <div className="bag-toast-meta">
          {frameLabel} · {toast.size.split(' (')[0]} · SL {toast.quantity}
        </div>
      </div>
      <button
        type="button"
        className="bag-toast-action"
        onClick={() => {
          onDismiss();
          onOpenBag();
        }}
      >
        Xem giỏ
      </button>
    </div>
  );
}
