import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { PillState } from '../scene/GalleryScene.js';
import { ActiveView, CursorMode, NavSectionModal } from '../types/index.js';

interface GalleryContextType {
  activeView: ActiveView;
  activePrintId: number;
  lastPrintId: number;
  focusedPrintId: number | null;
  cursorMode: CursorMode;
  pill: PillState;
  searchOpen: boolean;
  sectionModal: NavSectionModal;
  // Actions
  setActiveView: (view: ActiveView) => void;
  setActivePrintId: (id: number) => void;
  setLastPrintId: (id: number) => void;
  setFocusedPrintId: (id: number | null) => void;
  setCursorMode: (mode: CursorMode) => void;
  setPill: (pill: PillState) => void;
  openSearch: () => void;
  closeSearch: () => void;
  openSection: (section: NavSectionModal) => void;
  closeSection: () => void;
}

const GalleryContext = createContext<GalleryContextType | null>(null);

export function GalleryProvider({ children }: { children: React.ReactNode }) {
  const [activeView, setActiveView] = useState<ActiveView>('gallery');
  const [activePrintId, setActivePrintId] = useState<number>(0);
  const [lastPrintId, setLastPrintId] = useState<number>(0);
  const [focusedPrintId, setFocusedPrintId] = useState<number | null>(null);
  const [cursorMode, setCursorMode] = useState<CursorMode>('grab');
  const [pill, setPill] = useState<PillState>({ visible: false, x: 0, y: 0 });
  const [searchOpen, setSearchOpen] = useState(false);
  const [sectionModal, setSectionModal] = useState<NavSectionModal>(null);

  const openSearch = useCallback(() => {
    setSectionModal(null);
    setSearchOpen(true);
  }, []);

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
  }, []);

  const openSection = useCallback((section: NavSectionModal) => {
    setSearchOpen(false);
    setSectionModal(section);
  }, []);

  const closeSection = useCallback(() => {
    setSectionModal(null);
  }, []);

  const value = useMemo<GalleryContextType>(
    () => ({
      activeView,
      activePrintId,
      lastPrintId,
      focusedPrintId,
      cursorMode,
      pill,
      searchOpen,
      sectionModal,
      setActiveView,
      setActivePrintId,
      setLastPrintId,
      setFocusedPrintId,
      setCursorMode,
      setPill,
      openSearch,
      closeSearch,
      openSection,
      closeSection,
    }),
    [
      activeView,
      activePrintId,
      lastPrintId,
      focusedPrintId,
      cursorMode,
      pill,
      searchOpen,
      sectionModal,
      openSearch,
      closeSearch,
      openSection,
      closeSection,
    ],
  );

  return (
    <GalleryContext.Provider value={value}>{children}</GalleryContext.Provider>
  );
}

export function useGallery(): GalleryContextType {
  const context = useContext(GalleryContext);
  if (!context) {
    throw new Error('useGallery must be used within a GalleryProvider');
  }
  return context;
}
