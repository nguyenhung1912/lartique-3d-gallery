import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { orderApi, OrderCalculationResult } from '../api/orderApi.js';
import { CurrencyCode } from '../data/prints.js';
import {
  addOrMergeBagItem,
  BagLineItem,
  getBagSummary,
  removeBagItemByKey,
  updateBagItemQuantity,
} from '../utils/galleryMath.js';

const CURRENCY_ORDER: CurrencyCode[] = ['USD', 'EUR', 'GBP'];

export interface AddToBagPayload {
  printId: number;
  paper: string;
  size: string;
  signature: string;
  frame: string;
  quantity: number;
  unitPrice: number;
}

interface ShopContextType {
  bagItems: BagLineItem[];
  bagOpen: boolean;
  lastAddedKey: string | null;
  lastAddedNonce: number;
  currency: CurrencyCode;
  savedPrintIds: number[];
  bagCount: number;
  bagSubtotal: number;
  orderSummary: OrderCalculationResult | null;
  isCalculating: boolean;
  // Actions
  addToBag: (payload: AddToBagPayload) => void;
  updateBagQty: (key: string, delta: number) => void;
  removeBagItem: (key: string) => void;
  clearBag: () => void;
  openBag: () => void;
  closeBag: () => void;
  cycleCurrency: () => void;
  setCurrency: (currency: CurrencyCode) => void;
  toggleSavePrint: (printId: number) => void;
  isPrintSaved: (printId: number) => boolean;
}

const ShopContext = createContext<ShopContextType | null>(null);

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const [bagOpen, setBagOpen] = useState(false);
  const [bagItems, setBagItems] = useState<BagLineItem[]>([]);
  const [lastAddedKey, setLastAddedKey] = useState<string | null>(null);
  const [lastAddedNonce, setLastAddedNonce] = useState(0);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [savedPrintIds, setSavedPrintIds] = useState<number[]>([]);
  const [orderSummary, setOrderSummary] =
    useState<OrderCalculationResult | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);

  const debounceTimerRef = useRef<number | null>(null);

  // Sync with Backend Order Calculation
  useEffect(() => {
    if (bagItems.length === 0) {
      setOrderSummary(null);
      return;
    }

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = window.setTimeout(async () => {
      setIsCalculating(true);
      try {
        const payload = bagItems.map((item) => ({
          printId: item.printId,
          paper: item.paper,
          size: item.size,
          signature: item.signature,
          frame: item.frame,
          quantity: item.quantity,
        }));
        const summary = await orderApi.calculate(payload, currency);
        setOrderSummary(summary);
      } catch (err) {
        console.warn('Backend order calculation error, using client fallback:', err);
        setOrderSummary(null);
      } finally {
        setIsCalculating(false);
      }
    }, 200);

    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [bagItems, currency]);

  const addToBag = useCallback((payload: AddToBagPayload) => {
    setBagItems((prev) => {
      const { items, key } = addOrMergeBagItem(prev, {
        ...payload,
        addedAt: Date.now(),
      });
      setLastAddedKey(key);
      setLastAddedNonce((n) => n + 1);
      return items;
    });
    setBagOpen(true);
  }, []);

  const updateBagQty = useCallback((key: string, delta: number) => {
    setLastAddedKey(null);
    setBagItems((prev) => updateBagItemQuantity(prev, key, delta));
  }, []);

  const removeBagItem = useCallback((key: string) => {
    setLastAddedKey(null);
    setBagItems((prev) => removeBagItemByKey(prev, key));
  }, []);

  const clearBag = useCallback(() => {
    setLastAddedKey(null);
    setBagItems([]);
    setOrderSummary(null);
  }, []);

  const openBag = useCallback(() => {
    setLastAddedKey(null);
    setBagOpen(true);
  }, []);

  const closeBag = useCallback(() => {
    setBagOpen(false);
  }, []);

  const cycleCurrency = useCallback(() => {
    setCurrency((prev) => {
      const idx = CURRENCY_ORDER.indexOf(prev);
      return CURRENCY_ORDER[(idx + 1) % CURRENCY_ORDER.length];
    });
  }, []);

  const toggleSavePrint = useCallback((printId: number) => {
    setSavedPrintIds((prev) =>
      prev.includes(printId)
        ? prev.filter((id) => id !== printId)
        : [...prev, printId],
    );
  }, []);

  const isPrintSaved = useCallback(
    (printId: number) => savedPrintIds.includes(printId),
    [savedPrintIds],
  );

  const { count: bagCount, subtotal: bagSubtotal } = useMemo(
    () => getBagSummary(bagItems),
    [bagItems],
  );

  const value = useMemo<ShopContextType>(
    () => ({
      bagItems,
      bagOpen,
      lastAddedKey,
      lastAddedNonce,
      currency,
      savedPrintIds,
      bagCount,
      bagSubtotal,
      orderSummary,
      isCalculating,
      addToBag,
      updateBagQty,
      removeBagItem,
      clearBag,
      openBag,
      closeBag,
      cycleCurrency,
      setCurrency,
      toggleSavePrint,
      isPrintSaved,
    }),
    [
      bagItems,
      bagOpen,
      lastAddedKey,
      lastAddedNonce,
      currency,
      savedPrintIds,
      bagCount,
      bagSubtotal,
      orderSummary,
      isCalculating,
      addToBag,
      updateBagQty,
      removeBagItem,
      clearBag,
      openBag,
      closeBag,
      cycleCurrency,
      toggleSavePrint,
      isPrintSaved,
    ],
  );

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop(): ShopContextType {
  const context = useContext(ShopContext);
  if (!context) {
    throw new Error('useShop must be used within a ShopProvider');
  }
  return context;
}
