/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback } from 'react';
import {
  BagDrawer,
  CheckoutModal,
  GalleryCanvas,
  GalleryHud,
  ListView,
  NavBar,
  PrintPage,
  UtilityModals,
} from './components/index.js';
import { AuthProvider, useAuth } from './context/AuthContext.js';
import { GalleryProvider, useGallery } from './context/GalleryContext.js';
import { ShopProvider, useShop } from './context/ShopContext.js';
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

  const handleOpenPrint = useCallback(
    (printId: number, startRect?: ProjectedRect) => {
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
      const wasOverlay = activeView !== 'gallery';
      cleanupFlyer();
      setActiveView('gallery');
      sceneControls.setOverlayOpen(false);
      if (wasOverlay || typeof specificPrintId === 'number') {
        const targetId =
          typeof specificPrintId === 'number' ? specificPrintId : lastPrintId;
        sceneControls.returnToPrintAndFocus(targetId);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeView, cleanupFlyer, lastPrintId, setActiveView],
  );

  const handleGoList = useCallback(() => {
    cleanupFlyer();
    setActiveView('list');
    sceneControls.setOverlayOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleanupFlyer, setActiveView]);

  const isAnyModalOpen =
    searchOpen || sectionModal !== null || bagOpen || checkoutOpen;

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
    },
  });

  const isSolidNav = activeView !== 'gallery';

  return (
    <div className={sceneControls.introReady ? 'intro-ready' : ''}>
      <NavBar
        isSolid={isSolidNav}
        activeView={activeView}
        currency={currency}
        bagCount={bagCount}
        savedCount={savedPrintIds.length}
        userFullName={user?.fullName ?? null}
        onGoGallery={() => handleGoGallery()}
        onGoList={handleGoList}
        onOpenSearch={openSearch}
        onCycleCurrency={cycleCurrency}
        onOpenBag={openBag}
        onOpenSection={openSection}
      />

      <GalleryCanvas
        ref={sceneControls.galleryContainerRef}
        cursorMode={cursorMode}
        debugScene={sceneControls.debugScene}
        introReady={sceneControls.introReady}
      />

      <GalleryHud
        isHidden={activeView !== 'gallery'}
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
        onSelectList={handleGoList}
      />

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
        onAddToBag={addToBag}
        onSelectCollectionPrint={(id, rect) => handleOpenPrint(id, rect)}
        onViewInRoom={(id) => handleGoGallery(id)}
        onToggleSave={toggleSavePrint}
        savedCount={savedPrintIds.length}
        onGoGallery={() => handleGoGallery()}
        onGoList={handleGoList}
        onOpenSearch={openSearch}
        onSelectCurrency={setCurrency}
        onOpenSection={openSection}
      />

      <ListView
        isOpen={activeView === 'list'}
        prints={prints}
        currencies={currencies}
        currency={currency}
        savedCount={savedPrintIds.length}
        onSelectPrint={(id, rect) => handleOpenPrint(id, rect)}
        onGoGallery={() => handleGoGallery()}
        onGoList={handleGoList}
        onOpenSearch={openSearch}
        onSelectCurrency={setCurrency}
        onOpenSection={openSection}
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
