import {
  CELL_INSET,
  CURRENCIES,
  CurrencyCode,
  PRINTS,
  SHEET_COLS,
  SHEET_HEIGHT,
  SHEET_ROWS,
  SHEET_WIDTH,
} from '../data/prints';

export const ROOM_R = 18;
export const ROOM_RIN = 12.2;
export const ROOM_H = 6.2;
export const PRINT_W = 1.36;
export const PRINT_H = (1.36 * 763) / 567;
export const PRINT_Y = 1.95;

export const OUTER_COUNT = 36;
export const INNER_COUNT = 24;
export const SLOT_STEP = (2 * Math.PI) / OUTER_COUNT;

export const SMALL_SCREEN_QUERY =
  '(max-width: 819px), (orientation: portrait) and (max-width: 1100px), (orientation: landscape) and (max-height: 500px)';

export type WallSide = 'outer' | 'inner';

export interface CameraPose {
  th: number;
  r: number;
  yaw: number;
  y: number;
  pitch: number;
}

export interface PrintCropBox {
  x: number;
  y: number;
  w: number;
  h: number;
  repeatX: number;
  repeatY: number;
  offsetX: number;
  offsetY: number;
}

const SHEET_CELL_COUNT = 9;

export function getPrintCrop(printIndex: number): PrintCropBox {
  const safeIndex = ((printIndex % SHEET_CELL_COUNT) + SHEET_CELL_COUNT) % SHEET_CELL_COUNT;
  const col = safeIndex % 3;
  const row = Math.floor(safeIndex / 3);
  const [colStart, colEnd] = SHEET_COLS[col];
  const [rowStart, rowEnd] = SHEET_ROWS[row];

  const x = colStart + CELL_INSET;
  const y = rowStart + CELL_INSET;
  const w = colEnd - colStart - CELL_INSET * 2;
  const h = rowEnd - rowStart - CELL_INSET * 2;

  return {
    x,
    y,
    w,
    h,
    repeatX: w / SHEET_WIDTH,
    repeatY: h / SHEET_HEIGHT,
    offsetX: x / SHEET_WIDTH,
    offsetY: 1 - (y + h) / SHEET_HEIGHT,
  };
}

export function getDomCropStyle(
  printIndex: number,
  width: number,
  height: number,
): { backgroundSize: string; backgroundPosition: string } {
  const crop = getPrintCrop(printIndex);
  const sx = width / crop.w;
  const sy = height / crop.h;
  return {
    backgroundSize: `${(SHEET_WIDTH * sx).toFixed(3)}px ${(SHEET_HEIGHT * sy).toFixed(3)}px`,
    backgroundPosition: `${(-crop.x * sx).toFixed(3)}px ${(-crop.y * sy).toFixed(3)}px`,
  };
}

export function getWalkOffset(isPortraitSmall: boolean): number {
  return isPortraitSmall ? 0.14 + 0.9 * SLOT_STEP : 0.14;
}

export function getWalkPose(th: number, isPortraitSmall: boolean): CameraPose {
  if (isPortraitSmall) {
    return {
      th,
      r: 15.4,
      yaw: -0.42,
      y: 1.9,
      pitch: -0.1,
    };
  }
  return {
    th,
    r: 15.6,
    yaw: -0.3,
    y: 1.92,
    pitch: -0.12,
  };
}

export function getFocusPose(
  wall: WallSide,
  th: number,
  isPortraitSmall: boolean,
): CameraPose {
  const dist = isPortraitSmall ? 5.2 : 4.26;
  const yOffset = isPortraitSmall ? 1.05 : 0.52;
  return {
    th,
    r: wall === 'outer' ? ROOM_R - dist : ROOM_RIN + dist,
    yaw: wall === 'outer' ? Math.PI / 2 : -Math.PI / 2,
    y: PRINT_Y - yOffset,
    pitch: 0,
  };
}

export function getCameraPositionAndTarget(pose: CameraPose): {
  position: [number, number, number];
  lookAt: [number, number, number];
} {
  const cosTh = Math.cos(pose.th);
  const sinTh = Math.sin(pose.th);
  const px = pose.r * cosTh;
  const py = pose.y;
  const pz = pose.r * sinTh;

  // Tangent (sin th, 0, -cos th), normal (cos th, 0, sin th)
  const cosYaw = Math.cos(pose.yaw);
  const sinYaw = Math.sin(pose.yaw);
  const dx = cosYaw * sinTh + sinYaw * cosTh;
  const dz = cosYaw * -cosTh + sinYaw * sinTh;

  return {
    position: [px, py, pz],
    lookAt: [px + dx, py + pose.pitch, pz + dz],
  };
}

export function shortestAngleCopy(targetTh: number, currentTh: number): number {
  const twoPi = 2 * Math.PI;
  const diff = ((((targetTh - currentTh) % twoPi) + twoPi + Math.PI) % twoPi) - Math.PI;
  return currentTh + diff;
}

export function stepWalkSlot(
  currentTarget: number,
  direction: 1 | -1,
  walkOffset: number,
): number {
  return (Math.round((currentTarget - walkOffset) / SLOT_STEP) - direction) * SLOT_STEP + walkOffset;
}

export function nearestOuterSlotAngle(
  printIndex: number,
  currentTh: number,
): { slotIndex: number; angle: number } {
  const targetMod = ((printIndex % PRINTS.length) + PRINTS.length) % PRINTS.length;
  let bestSlot = targetMod;
  let bestAngle = targetMod * SLOT_STEP;
  let bestDist = Infinity;

  for (let s = targetMod; s < OUTER_COUNT; s += PRINTS.length) {
    const baseAngle = s * SLOT_STEP;
    const wrapped = shortestAngleCopy(baseAngle, currentTh);
    const dist = Math.abs(wrapped - currentTh);
    if (dist < bestDist) {
      bestDist = dist;
      bestSlot = s;
      bestAngle = wrapped;
    }
  }
  return { slotIndex: bestSlot, angle: bestAngle };
}

export function easeOutQuad(t: number): number {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u;
}

export function easeOutCubic(t: number): number {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u;
}

export function easeOutQuart(t: number): number {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u * u;
}

export function easeOutExpo(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped >= 1 ? 1 : 1 - Math.pow(2, -10 * clamped);
}

export function interpolateFocusPose(
  from: CameraPose,
  to: CameraPose,
  t: number,
): CameraPose {
  const eTh = easeOutQuart(t);
  const eYaw = easeOutQuad(t);
  const eOther = easeOutCubic(t);
  return {
    th: from.th + (to.th - from.th) * eTh,
    yaw: from.yaw + (to.yaw - from.yaw) * eYaw,
    r: from.r + (to.r - from.r) * eOther,
    y: from.y + (to.y - from.y) * eOther,
    pitch: from.pitch + (to.pitch - from.pitch) * eOther,
  };
}

export function computeSmoothWalkAngle(
  currentTh: number,
  targetTh: number,
  dt: number,
): number {
  if (dt <= 0) return currentTh;
  const alpha = 1 - Math.exp(-dt / 0.36);
  return currentTh + (targetTh - currentTh) * alpha;
}

export function getCollectionPrintIds(currentId: number): number[] {
  const n = PRINTS.length;
  return [0, 1, 2, 3].map((offset) => (currentId + offset) % n);
}

export interface BagLineItem {
  key: string;
  printId: number;
  paper: string;
  size: string;
  signature: string;
  frame: string;
  quantity: number;
  unitPrice: number;
  addedAt: number;
}

export function makeBagKey(
  printId: number,
  size: string,
  paper: string,
  signature: string,
  frame: string,
): string {
  return `${printId}|${size}|${paper}|${signature}|${frame}`;
}

export function addOrMergeBagItem(
  items: BagLineItem[],
  entry: Omit<BagLineItem, 'key'>,
): { items: BagLineItem[]; key: string } {
  const key = makeBagKey(
    entry.printId,
    entry.size,
    entry.paper,
    entry.signature,
    entry.frame,
  );
  const existingIdx = items.findIndex((item) => item.key === key);
  if (existingIdx >= 0) {
    const next = items.map((item, idx) =>
      idx === existingIdx
        ? {
            ...item,
            quantity: Math.min(99, item.quantity + entry.quantity),
            addedAt: entry.addedAt,
          }
        : item,
    );
    return { items: next, key };
  }
  return {
    items: [{ ...entry, key }, ...items],
    key,
  };
}

export function updateBagItemQuantity(
  items: BagLineItem[],
  key: string,
  delta: number,
): BagLineItem[] {
  return items
    .map((item) =>
      item.key === key
        ? { ...item, quantity: item.quantity + delta }
        : item,
    )
    .filter((item) => item.quantity > 0);
}

export function removeBagItemByKey(
  items: BagLineItem[],
  key: string,
): BagLineItem[] {
  return items.filter((item) => item.key !== key);
}

export function getBagSummary(items: BagLineItem[]): {
  count: number;
  subtotal: number;
} {
  let count = 0;
  let subtotal = 0;
  for (const item of items) {
    count += item.quantity;
    subtotal += item.unitPrice * item.quantity;
  }
  return { count, subtotal };
}

export function formatMoney(
  usdAmount: number,
  currency: CurrencyCode,
  spacedSymbol = true,
  currencyMap: Record<CurrencyCode, { symbol: string; rate: number }> = CURRENCIES,
): string {
  const cfg = currencyMap[currency] ?? CURRENCIES[currency] ?? CURRENCIES.VND;

  if (currency === 'VND') {
    const vndAmount = Math.round(usdAmount * cfg.rate);
    const formatted = vndAmount.toLocaleString('vi-VN');
    return spacedSymbol ? `${formatted} ${cfg.symbol}` : `${formatted}${cfg.symbol}`;
  }

  const converted = Math.round(usdAmount * cfg.rate * 100) / 100;
  if (spacedSymbol) {
    return `${cfg.symbol} ${converted.toFixed(2)}`;
  }
  return Number.isInteger(converted)
    ? `${cfg.symbol}${converted}`
    : `${cfg.symbol}${converted.toFixed(2)}`;
}
