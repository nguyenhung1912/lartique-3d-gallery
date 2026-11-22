import { CurrencyCode, PrintItem } from '../data/prints.js';
import { PillState, ProjectedRect } from '../scene/GalleryScene.js';
import { BagLineItem } from '../utils/galleryMath.js';

export type ActiveView = 'gallery' | 'list' | 'page';
export type NavSectionModal = 'info' | 'auctions' | 'help' | 'account' | 'saved' | null;
export type CursorMode = 'grab' | 'grabbing' | 'pointer';

export interface SceneDebugState {
  mode: string;
  theta: number;
  focusedPrintId: number | null;
}

export type {
  BagLineItem,
  CurrencyCode,
  PillState,
  PrintItem,
  ProjectedRect,
};
