/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BagDrawer } from './components/BagDrawer';
import { GalleryHud } from './components/GalleryHud';
import { ListView } from './components/ListView';
import { NavBar, NavSectionModal } from './components/NavBar';
import { PrintPage } from './components/PrintPage';
import { UtilityModals } from './components/UtilityModals';
import { ARTWORK_SHEET_URL, CurrencyCode } from './data/prints';
import {
  GallerySceneController,
  PillState,
  ProjectedRect,
} from './scene/GalleryScene';
import {
  addOrMergeBagItem,
  BagLineItem,
  getBagSummary,
  getDomCropStyle,
  removeBagItemByKey,
  updateBagItemQuantity,
} from './utils/galleryMath';

type ActiveView = 'gallery' | 'list' | 'page';

const CURRENCY_ORDER: CurrencyCode[] = ['USD', 'EUR', 'GBP'];

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function App() {
  const galleryContainerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<GallerySceneController | null>(null);
  const heroFrameRef = useRef<HTMLDivElement | null>(null);
  const pageSectionRef = useRef<HTMLElement | null>(null);

  const detailsTimerRef = useRef<number | null>(null);
  const activeFlyerRef = useRef<HTMLDivElement | null>(null);

  const [introReady, setIntroReady] = useState(false);
  const [activeView, setActiveView] = useState<ActiveView>('gallery');
  const [activePrintId, setActivePrintId] = useState<number>(0);
  const [lastPrintId, setLastPrintId] = useState<number>(0);
  const [focusedPrintId, setFocusedPrintId] = useState<number | null>(null);
  const [cursorMode, setCursorMode] = useState<'grab' | 'grabbing' | 'pointer'>('grab');
  const [pill, setPill] = useState<PillState>({ visible: false, x: 0, y: 0 });
  const [debugScene, setDebugScene] = useState({
    mode: 'intro',
    theta: 0.14,
    focusedPrintId: null as number | null,
  });

  // Print page transition states
  const [isFlying, setIsFlying] = useState(false);
  const [detailsShown, setDetailsShown] = useState(true);

  // Shop / drawer / utility state
  const [bagOpen, setBagOpen] = useState(false);
  const [bagItems, setBagItems] = useState<BagLineItem[]>([]);
  const [lastAddedKey, setLastAddedKey] = useState<string | null>(null);
  const [lastAddedNonce, setLastAddedNonce] = useState(0);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [savedPrintIds, setSavedPrintIds] = useState<number[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [sectionModal, setSectionModal] = useState<NavSectionModal>(null);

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

  const openPrintWithFlyer = useCallback(
    (printId: number, startRect?: ProjectedRect) => {
      cleanupFlyer();
      const reduced = prefersReducedMotion();

      setActivePrintId(printId);
      setLastPrintId(printId);
      setActiveView('page');
      sceneRef.current?.setOverlayOpen(true);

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

        const crop = getDomCropStyle(printId, destRect.width, destRect.height);
        const flyer = document.createElement('div');
        flyer.style.position = 'fixed';
        flyer.style.left = `${destRect.left}px`;
        flyer.style.top = `${destRect.top}px`;
        flyer.style.width = `${destRect.width}px`;
        flyer.style.height = `${destRect.height}px`;
        flyer.style.zIndex = '35';
        flyer.style.pointerEvents = 'none';
        flyer.style.backgroundImage = `url("${ARTWORK_SHEET_URL}")`;
        flyer.style.backgroundRepeat = 'no-repeat';
        flyer.style.backgroundSize = crop.backgroundSize;
        flyer.style.backgroundPosition = crop.backgroundPosition;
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

  // Store latest openPrintWithFlyer in ref so WebGL mount effect stays stable
  const openPrintRef = useRef(openPrintWithFlyer);
  openPrintRef.current = openPrintWithFlyer;

  // Mount Three.js curved gallery scene once
  useEffect(() => {
    const container = galleryContainerRef.current;
    if (!container) return;

    let textureLoaded = false;
    let fontsLoaded = false;
    let started = false;
    const autostart = new URLSearchParams(window.location.search).get('autostart') === '1';

    const tryStartIntro = () => {
      if (started) return;
      if (autostart || (textureLoaded && fontsLoaded)) {
        started = true;
        setIntroReady(true);
        sceneRef.current?.startIntro(autostart);
      }
    };

    const controller = new GallerySceneController(container, {
      onFocusChange: (id) => {
        setFocusedPrintId(id);
        if (id !== null) {
          setLastPrintId(id);
        }
      },
      onOpenPrint: (id, rect) => {
        openPrintRef.current(id, rect);
      },
      onPillChange: (nextPill) => {
        setPill(nextPill);
      },
      onCursorChange: (nextCursor) => {
        setCursorMode(nextCursor);
      },
      onTextureReady: () => {
        textureLoaded = true;
        tryStartIntro();
      },
      onDebugStateChange: (dbg) => {
        setDebugScene(dbg);
      },
    });
    sceneRef.current = controller;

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
      cleanupFlyer();
      controller.dispose();
      sceneRef.current = null;
    };
  }, [cleanupFlyer]);

  const handleGoGallery = useCallback(
    (specificPrintId?: number) => {
      const wasOverlay = activeView !== 'gallery';
      cleanupFlyer();
      setIsFlying(false);
      setDetailsShown(true);
      setActiveView('gallery');
      sceneRef.current?.setOverlayOpen(false);
      if (wasOverlay || typeof specificPrintId === 'number') {
        const targetId =
          typeof specificPrintId === 'number' ? specificPrintId : lastPrintId;
        sceneRef.current?.returnToPrintAndFocus(targetId);
      }
    },
    [activeView, cleanupFlyer, lastPrintId],
  );

  const handleGoList = useCallback(() => {
    cleanupFlyer();
    setIsFlying(false);
    setActiveView('list');
    sceneRef.current?.setOverlayOpen(true);
  }, [cleanupFlyer]);

  const handleAddToBag = useCallback(
    (config: {
      printId: number;
      paper: string;
      size: string;
      signature: string;
      frame: string;
      quantity: number;
      unitPrice: number;
    }) => {
      const { items, key } = addOrMergeBagItem(bagItems, {
        ...config,
        addedAt: Date.now(),
      });
      setBagItems(items);
      setLastAddedKey(key);
      setLastAddedNonce((n) => n + 1);
      setBagOpen(true);
    },
    [bagItems],
  );

  const handleUpdateBagQty = useCallback((key: string, delta: number) => {
    setLastAddedKey(null);
    setBagItems((prev) => updateBagItemQuantity(prev, key, delta));
  }, []);

  const handleRemoveBagItem = useCallback((key: string) => {
    setLastAddedKey(null);
    setBagItems((prev) => removeBagItemByKey(prev, key));
  }, []);

  const handleClearBag = useCallback(() => {
    setLastAddedKey(null);
    setBagItems([]);
  }, []);

  const handleToggleSave = useCallback((printId: number) => {
    setSavedPrintIds((prev) =>
      prev.includes(printId)
        ? prev.filter((id) => id !== printId)
        : [...prev, printId],
    );
  }, []);

  const handleCycleCurrency = useCallback(() => {
    setCurrency((prev) => {
      const idx = CURRENCY_ORDER.indexOf(prev);
      return CURRENCY_ORDER[(idx + 1) % CURRENCY_ORDER.length];
    });
  }, []);

  // Global keyboard shortcuts (Arrows, Escape, Cmd/Ctrl+K)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSectionModal(null);
        setSearchOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        if (searchOpen) {
          setSearchOpen(false);
          return;
        }
        if (sectionModal) {
          setSectionModal(null);
          return;
        }
        if (bagOpen) {
          setBagOpen(false);
          return;
        }
        if (activeView !== 'gallery') {
          handleGoGallery();
          return;
        }
        sceneRef.current?.stepBack();
        return;
      }

      // Skip arrow shortcuts while typing in search or while modals/overlays are open
      if (searchOpen || sectionModal || bagOpen || activeView !== 'gallery') {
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
  }, [activeView, bagOpen, handleGoGallery, searchOpen, sectionModal]);

  const { count: bagCount } = getBagSummary(bagItems);
  const isSolidNav = activeView !== 'gallery';

  return (
    <div className={introReady ? 'intro-ready' : ''}>
      <NavBar
        isSolid={isSolidNav}
        activeView={activeView}
        currency={currency}
        bagCount={bagCount}
        savedCount={savedPrintIds.length}
        onGoGallery={() => handleGoGallery()}
        onGoList={handleGoList}
        onOpenSearch={() => {
          setSectionModal(null);
          setSearchOpen(true);
        }}
        onCycleCurrency={handleCycleCurrency}
        onOpenBag={() => {
          setLastAddedKey(null);
          setBagOpen(true);
        }}
        onOpenSection={(section) => {
          setSearchOpen(false);
          setSectionModal(section);
        }}
      />

      <main
        id="gallery"
        ref={galleryContainerRef}
        className={
          cursorMode === 'grabbing'
            ? 'cursor-grabbing'
            : cursorMode === 'pointer'
              ? 'cursor-pointer'
              : ''
        }
        data-mode={debugScene.mode}
        data-theta={debugScene.theta}
        data-focused-print={debugScene.focusedPrintId ?? ''}
        aria-label="Hành lang phòng trưng bày 3D uốn cong Zestwell"
      >
        <div id="veil" className={introReady ? 'is-cleared' : ''} />
      </main>

      <GalleryHud
        isHidden={activeView !== 'gallery'}
        isFocused={focusedPrintId !== null}
        activeMode={activeView === 'list' ? 'list' : 'gallery'}
        pill={pill}
        onPrev={() => sceneRef.current?.step(-1)}
        onNext={() => sceneRef.current?.step(1)}
        onSelectGallery={() => handleGoGallery()}
        onSelectList={handleGoList}
      />

      <PrintPage
        isOpen={activeView === 'page'}
        printId={activePrintId}
        currency={currency}
        isFlying={isFlying}
        detailsShown={detailsShown}
        isSaved={savedPrintIds.includes(activePrintId)}
        heroFrameRef={heroFrameRef}
        sectionRef={pageSectionRef}
        onAddToBag={handleAddToBag}
        onSelectCollectionPrint={(id, rect) => openPrintWithFlyer(id, rect)}
        onViewInRoom={(id) => handleGoGallery(id)}
        onToggleSave={handleToggleSave}
        savedCount={savedPrintIds.length}
        onGoGallery={() => handleGoGallery()}
        onGoList={handleGoList}
        onOpenSearch={() => {
          setSectionModal(null);
          setSearchOpen(true);
        }}
        onSelectCurrency={setCurrency}
        onOpenSection={(section) => {
          setSearchOpen(false);
          setSectionModal(section);
        }}
      />

      <ListView
        isOpen={activeView === 'list'}
        currency={currency}
        savedCount={savedPrintIds.length}
        onSelectPrint={(id, rect) => openPrintWithFlyer(id, rect)}
        onGoGallery={() => handleGoGallery()}
        onGoList={handleGoList}
        onOpenSearch={() => {
          setSectionModal(null);
          setSearchOpen(true);
        }}
        onSelectCurrency={setCurrency}
        onOpenSection={(section) => {
          setSearchOpen(false);
          setSectionModal(section);
        }}
      />

      <BagDrawer
        isOpen={bagOpen}
        items={bagItems}
        lastAddedKey={lastAddedKey}
        lastAddedNonce={lastAddedNonce}
        currency={currency}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateBagQty}
        onRemoveItem={handleRemoveBagItem}
        onClearBag={handleClearBag}
      />

      <UtilityModals
        searchOpen={searchOpen}
        sectionModal={sectionModal}
        savedPrintIds={savedPrintIds}
        currency={currency}
        onCloseSearch={() => setSearchOpen(false)}
        onCloseSection={() => setSectionModal(null)}
        onOpenPrintFromModal={(id) => openPrintWithFlyer(id)}
      />
    </div>
  );
}
