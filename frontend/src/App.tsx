/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpIcon,
  BagDrawer,
  CheckoutModal,
  GalleryCanvas,
  GalleryHud,
  ListView,
  NavBar,
  PrintPage,
  SiteFooter,
  UtilityModals,
} from './components/index.js';
import { BagToast, BagToastData } from './components/bag/BagToast.js';
import { FlyToBagFlight, FlyToBagOverlay } from './components/bag/FlyToBagOverlay.js';
import { AuthProvider, useAuth } from './context/AuthContext.js';
import { GalleryProvider, useGallery } from './context/GalleryContext.js';
import { ShopProvider, useShop } from './context/ShopContext.js';
import { PrintCategoryFilter } from './data/prints.js';
import { useFlyTransition } from './hooks/useFlyTransition.js';
import { useGalleryScene } from './hooks/useGalleryScene.js';
import { ProjectedRect } from './types/index.js';

function GalleryApp() {
  const { user } = useAuth();
  const {
    activeView,
    setActiveView,
    activePrintId,
    setActivePrintId,
    lastPrintId,
    setLastPrintId,
    focusedPrintId,
    setFocusedPrintId,
    cursorMode,
    setCursorMode,
    pill,
    setPill,
    searchOpen,
    openSearch,
    closeSearch,
    sectionModal,
    openSection,
    closeSection,
  } = useGallery();

  const {
    prints,
    currencies,
    currency,
    setCurrency,
    cycleCurrency,
    bagItems,
    bagOpen,
    checkoutOpen,
    recentOrderCodes,
    bagCount,
    lastAddedKey,
    lastAddedNonce,
    orderSummary,
    addToBag,
    updateBagQty,
    removeBagItem,
    clearBag,
    openBag,
    closeBag,
    openCheckout,
    closeCheckout,
    recordOrderCode,
    savedPrintIds,
    toggleSavePrint,
    isPrintSaved,
  } = useShop();

  const {
    isFlying,
    detailsShown,
    heroFrameRef,
    pageSectionRef,
    startFlyTransition,
    cleanupFlyer,
  } = useFlyTransition();

  const [galleryFooterOpen, setGalleryFooterOpen] = useState(false);
  const [isGalleryScrolling, setIsGalleryScrolling] = useState(false);
  const scrollIdleTimerRef = useRef<number | null>(null);
  const [selectedCategory, setSelectedCategory] =
    useState<PrintCategoryFilter>('all');
  const [bagToast, setBagToast] = useState<BagToastData | null>(null);
  const [bagFlight, setBagFlight] = useState<FlyToBagFlight | null>(null);
  const [bagBounceNonce, setBagBounceNonce] = useState(0);
  const pendingToastRef = useRef<BagToastData | null>(null);
  const galleryFooterRef = useRef<HTMLElement | null>(null);

  const handleAddToBag = useCallback(
    (
      payload: Parameters<typeof addToBag>[0] & {
        originPoint?: { x: number; y: number };
      },
    ) => {
      const { originPoint, ...bagPayload } = payload;
      addToBag(bagPayload);

      const toastData: BagToastData = {
        nonce: Date.now(),
        printId: bagPayload.printId,
        frame: bagPayload.frame,
        size: bagPayload.size,
        quantity: bagPayload.quantity,
      };

      const bagBtn = document.querySelector<HTMLElement>('[data-testid="nav-bag-btn"]');
      const bagRect = bagBtn?.getBoundingClientRect();

      if (originPoint && bagRect && bagRect.width > 0) {
        pendingToastRef.current = toastData;
        setBagFlight({
          nonce: toastData.nonce,
          printId: bagPayload.printId,
          frame: bagPayload.frame,
          startX: originPoint.x,
          startY: originPoint.y,
          endX: bagRect.left + bagRect.width / 2,
          endY: bagRect.top + bagRect.height / 2,
        });
      } else {
        setBagBounceNonce((n) => n + 1);
        setBagToast(toastData);
      }
    },
    [addToBag],
  );

  const handleBuyNow = useCallback(
    (payload: Parameters<typeof addToBag>[0]) => {
      addToBag(payload);
      openCheckout();
    },
    [addToBag, openCheckout],
  );

  const handleBagFlightLand = useCallback(() => {
    setBagFlight(null);
    setBagBounceNonce((n) => n + 1);
    if (pendingToastRef.current) {
      setBagToast(pendingToastRef.current);
      pendingToastRef.current = null;
    }
  }, []);

  const dismissBagToast = useCallback(() => {
    setBagToast(null);
  }, []);

  const handleOpenPrint = useCallback(
    (printId: number, startRect?: ProjectedRect) => {
      setGalleryFooterOpen(false);
      setActivePrintId(printId);
      setLastPrintId(printId);
      setActiveView('page');
      sceneControls.setOverlayOpen(true);
      startFlyTransition(printId, startRect);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setActivePrintId, setLastPrintId, setActiveView, startFlyTransition],
  );

  const handleGoGallery = useCallback(
    (specificPrintId?: number) => {
      const wasOverlay = activeView !== 'gallery' || galleryFooterOpen;
      setGalleryFooterOpen(false);
      cleanupFlyer();
      setActiveView('gallery');
      sceneControls.setOverlayOpen(false);
      if (activeView !== 'gallery' || typeof specificPrintId === 'number') {
        const targetId =
          typeof specificPrintId === 'number' ? specificPrintId : lastPrintId;
        sceneControls.returnToPrintAndFocus(targetId);
      } else if (wasOverlay) {
        // Returned smoothly from footer back to current 3D gallery view
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeView, galleryFooterOpen, cleanupFlyer, lastPrintId, setActiveView],
  );

  const handleGoList = useCallback(
    (category?: PrintCategoryFilter) => {
      if (typeof category === 'string') {
        setSelectedCategory(category);
      } else {
        setSelectedCategory('all');
      }
      setGalleryFooterOpen(false);
      closeSearch();
      cleanupFlyer();
      setActiveView('list');
      sceneControls.setOverlayOpen(true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cleanupFlyer, closeSearch, setActiveView],
  );

  const handleSelectCategory = useCallback(
    (category: PrintCategoryFilter) => {
      setSelectedCategory(category);
      setGalleryFooterOpen(false);
      closeSearch();
      cleanupFlyer();
      setActiveView('list');
      sceneControls.setOverlayOpen(true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cleanupFlyer, closeSearch, setActiveView],
  );

  const handleOpenGalleryFooter = useCallback(() => {
    setGalleryFooterOpen(true);
    sceneControls.setOverlayOpen(true);
    galleryFooterRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCloseGalleryFooter = useCallback(() => {
    setGalleryFooterOpen(false);
    sceneControls.setOverlayOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isAnyModalOpen =
    searchOpen ||
    sectionModal !== null ||
    bagOpen ||
    checkoutOpen ||
    galleryFooterOpen;

  const sceneControls = useGalleryScene({
    onOpenPrint: handleOpenPrint,
    onFocusChange: (id) => {
      setFocusedPrintId(id);
      if (id !== null) {
        setLastPrintId(id);
      }
    },
    onPillChange: setPill,
    onCursorChange: setCursorMode,
    activeView,
    isAnyModalOpen,
    onStepBackToGallery: handleGoGallery,
    onToggleSearch: openSearch,
    onCloseModals: () => {
      if (checkoutOpen) closeCheckout();
      else if (searchOpen) closeSearch();
      else if (sectionModal) closeSection();
      else if (bagOpen) closeBag();
      else if (galleryFooterOpen) handleCloseGalleryFooter();
    },
  });

  const isSolidNav = activeView !== 'gallery' || galleryFooterOpen;

  // Fade out HUD & NavBar smoothly while scrolling through the 3D gallery, fade back in when idle
  useEffect(() => {
    const canImmersiveFade = activeView === 'gallery' && !isAnyModalOpen;
    if (!canImmersiveFade) {
      if (scrollIdleTimerRef.current !== null) {
        window.clearTimeout(scrollIdleTimerRef.current);
        scrollIdleTimerRef.current = null;
      }
      setIsGalleryScrolling(false);
      return;
    }

    const triggerScrollFade = () => {
      setIsGalleryScrolling(true);
      if (scrollIdleTimerRef.current !== null) {
        window.clearTimeout(scrollIdleTimerRef.current);
      }
      scrollIdleTimerRef.current = window.setTimeout(() => {
        setIsGalleryScrolling(false);
        scrollIdleTimerRef.current = null;
      }, 1100);
    };

    window.addEventListener('wheel', triggerScrollFade, { passive: true });
    window.addEventListener('touchmove', triggerScrollFade, { passive: true });

    return () => {
      window.removeEventListener('wheel', triggerScrollFade);
      window.removeEventListener('touchmove', triggerScrollFade);
      if (scrollIdleTimerRef.current !== null) {
        window.clearTimeout(scrollIdleTimerRef.current);
        scrollIdleTimerRef.current = null;
      }
    };
  }, [activeView, isAnyModalOpen]);

  const rootClassName = [
    sceneControls.introReady ? 'intro-ready' : '',
    isGalleryScrolling ? 'is-scrolling-immersive' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClassName}>
      <NavBar
        isSolid={isSolidNav}
        activeView={activeView}
        prints={prints}
        currencies={currencies}
        currency={currency}
        selectedCategory={selectedCategory}
        searchExpanded={searchOpen}
        bagCount={bagCount}
        bagBounceNonce={bagBounceNonce}
        savedCount={savedPrintIds.length}
        userFullName={user?.fullName ?? null}
        onGoGallery={() => handleGoGallery()}
        onGoList={handleGoList}
        onSelectCategory={handleSelectCategory}
        onSearchExpandedChange={(expanded) =>
          expanded ? openSearch() : closeSearch()
        }
        onOpenPrintFromSearch={(id) => handleOpenPrint(id)}
        onCycleCurrency={cycleCurrency}
        onOpenBag={openBag}
        onOpenSection={openSection}
      />

      <GalleryCanvas
        ref={sceneControls.galleryContainerRef}
        cursorMode={cursorMode}
        debugScene={sceneControls.debugScene}
        introReady={sceneControls.introReady}
        webglUnavailable={sceneControls.webglUnavailable}
        onSwitchToList={() => handleGoList('all')}
      />

      <GalleryHud
        isHidden={activeView !== 'gallery' || galleryFooterOpen}
        isFocused={focusedPrintId !== null}
        focusedPlaque={sceneControls.focusedPlaque}
        prints={prints}
        currencies={currencies}
        currency={currency}
        activeMode={activeView === 'list' ? 'list' : 'gallery'}
        pill={pill}
        onPrev={() => sceneControls.step(-1)}
        onNext={() => sceneControls.step(1)}
        onSelectGallery={() => handleGoGallery()}
        onSelectList={() => handleGoList('all')}
        onScrollToFooter={handleOpenGalleryFooter}
      />

      <section
        id="gallery-footer"
        ref={galleryFooterRef}
        className={galleryFooterOpen && activeView === 'gallery' ? 'is-open' : ''}
        aria-hidden={!(galleryFooterOpen && activeView === 'gallery')}
        inert={!(galleryFooterOpen && activeView === 'gallery')}
        aria-label="Chân trang L'ARTIQUE"
      >
        <div className="gallery-footer-top-bar">
          <button
            type="button"
            className="gallery-footer-back-btn"
            onClick={handleCloseGalleryFooter}
            tabIndex={galleryFooterOpen && activeView === 'gallery' ? 0 : -1}
            data-testid="gallery-footer-back-btn"
          >
            <ArrowUpIcon className="scroll-arrow-svg is-up" />
            <span>CUỘN LÊN PHÒNG TRIỂN LÃM 3D</span>
          </button>
        </div>
        <SiteFooter
          currency={currency}
          printsCount={prints.length}
          savedCount={savedPrintIds.length}
          isVisible={galleryFooterOpen && activeView === 'gallery'}
          onGoGallery={handleCloseGalleryFooter}
          onGoList={() => handleGoList('all')}
          onSelectCategory={handleSelectCategory}
          onOpenSearch={openSearch}
          onSelectCurrency={setCurrency}
          onOpenSection={openSection}
          onScrollTop={handleCloseGalleryFooter}
        />
      </section>

      <PrintPage
        isOpen={activeView === 'page'}
        printId={activePrintId}
        prints={prints}
        currencies={currencies}
        currency={currency}
        isFlying={isFlying}
        detailsShown={detailsShown}
        isSaved={isPrintSaved(activePrintId)}
        heroFrameRef={heroFrameRef}
        sectionRef={pageSectionRef}
        onAddToBag={handleAddToBag}
        onBuyNow={handleBuyNow}
        onSelectCollectionPrint={(id, rect) => handleOpenPrint(id, rect)}
        onViewInRoom={(id) => handleGoGallery(id)}
        onToggleSave={toggleSavePrint}
        savedCount={savedPrintIds.length}
        onGoGallery={() => handleGoGallery()}
        onGoList={() => handleGoList('all')}
        onSelectCategory={handleSelectCategory}
        onOpenSearch={openSearch}
        onSelectCurrency={setCurrency}
        onOpenSection={openSection}
      />

      <ListView
        isOpen={activeView === 'list'}
        prints={prints}
        currencies={currencies}
        currency={currency}
        selectedCategory={selectedCategory}
        savedCount={savedPrintIds.length}
        onSelectCategory={handleSelectCategory}
        onSelectPrint={(id, rect) => handleOpenPrint(id, rect)}
        onGoGallery={() => handleGoGallery()}
        onGoList={() => handleGoList('all')}
        onOpenSearch={openSearch}
        onSelectCurrency={setCurrency}
        onOpenSection={openSection}
      />

      <FlyToBagOverlay flight={bagFlight} onLand={handleBagFlightLand} />

      <BagToast
        toast={bagToast}
        prints={prints}
        onDismiss={dismissBagToast}
        onOpenBag={openBag}
      />

      <BagDrawer
        isOpen={bagOpen}
        prints={prints}
        currencies={currencies}
        items={bagItems}
        lastAddedKey={lastAddedKey}
        lastAddedNonce={lastAddedNonce}
        currency={currency}
        orderSummary={orderSummary}
        onClose={closeBag}
        onUpdateQty={updateBagQty}
        onRemoveItem={removeBagItem}
        onOpenCheckout={openCheckout}
      />

      <CheckoutModal
        isOpen={checkoutOpen}
        user={user}
        prints={prints}
        currencies={currencies}
        items={bagItems}
        currency={currency}
        orderSummary={orderSummary}
        onClose={closeCheckout}
        onOrderCreated={(order) => {
          recordOrderCode(order.orderCode);
          clearBag();
        }}
        onOpenOrderLookup={() => openSection('account')}
      />

      <UtilityModals
        searchOpen={searchOpen}
        sectionModal={sectionModal}
        prints={prints}
        currencies={currencies}
        savedPrintIds={savedPrintIds}
        recentOrderCodes={recentOrderCodes}
        currency={currency}
        onCloseSearch={closeSearch}
        onCloseSection={closeSection}
        onOpenPrintFromModal={(id) => handleOpenPrint(id)}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ShopProvider>
        <GalleryProvider>
          <GalleryApp />
        </GalleryProvider>
      </ShopProvider>
    </AuthProvider>
  );
}
