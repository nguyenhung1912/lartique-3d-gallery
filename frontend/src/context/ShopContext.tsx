import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { authApi } from '../api/authApi.js';
import { currencyApi } from '../api/currencyApi.js';
import { orderApi, OrderCalculationResult } from '../api/orderApi.js';
import { printApi } from '../api/printApi.js';
import { useAuth } from './AuthContext.js';
import {
  CURRENCIES,
  CurrencyCode,
  PRINTS,
  PrintItem,
} from '../data/prints.js';
import {
  addOrMergeBagItem,
  BagLineItem,
  getBagSummary,
  removeBagItemByKey,
  updateBagItemQuantity,
} from '../utils/galleryMath.js';

const CURRENCY_ORDER: CurrencyCode[] = ['VND', 'USD', 'EUR'];
const STORAGE_KEYS = {
  bag: 'zestwell:bag:v1',
  saved: 'zestwell:saved:v1',
  currency: 'zestwell:currency:v2',
  recentOrders: 'zestwell:orders:v1',
} as const;

export type CurrencyRateMap = Record<
  CurrencyCode,
  { symbol: string; rate: number }
>;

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
  prints: readonly PrintItem[];
  currencies: CurrencyRateMap;
  isCatalogSynced: boolean;
  bagItems: BagLineItem[];
  bagOpen: boolean;
  checkoutOpen: boolean;
  recentOrderCodes: string[];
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
  openCheckout: () => void;
  closeCheckout: () => void;
  recordOrderCode: (orderCode: string) => void;
  cycleCurrency: () => void;
  setCurrency: (currency: CurrencyCode) => void;
  toggleSavePrint: (printId: number) => void;
  isPrintSaved: (printId: number) => boolean;
}

function loadFromStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveToStorage(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

function loadInitialBag(): BagLineItem[] {
  const parsed = loadFromStorage<unknown>(STORAGE_KEYS.bag, []);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (item): item is BagLineItem =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as BagLineItem).key === 'string' &&
      typeof (item as BagLineItem).printId === 'number' &&
      typeof (item as BagLineItem).quantity === 'number' &&
      (item as BagLineItem).quantity > 0,
  );
}

function loadInitialSaved(): number[] {
  const parsed = loadFromStorage<unknown>(STORAGE_KEYS.saved, []);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((id): id is number => typeof id === 'number');
}

function loadInitialCurrency(): CurrencyCode {
  const parsed = loadFromStorage<unknown>(STORAGE_KEYS.currency, 'VND');
  return typeof parsed === 'string' &&
    CURRENCY_ORDER.includes(parsed as CurrencyCode)
    ? (parsed as CurrencyCode)
    : 'VND';
}

function loadInitialRecentOrders(): string[] {
  const parsed = loadFromStorage<unknown>(STORAGE_KEYS.recentOrders, []);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((code): code is string => typeof code === 'string').slice(0, 10);
}

const ShopContext = createContext<ShopContextType | null>(null);

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [prints, setPrints] = useState<readonly PrintItem[]>(PRINTS);
  const [currencies, setCurrencies] = useState<CurrencyRateMap>(CURRENCIES);
  const [isCatalogSynced, setIsCatalogSynced] = useState(false);

  const [bagOpen, setBagOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [recentOrderCodes, setRecentOrderCodes] = useState<string[]>(
    loadInitialRecentOrders,
  );
  const [bagItems, setBagItems] = useState<BagLineItem[]>(loadInitialBag);
  const [lastAddedKey, setLastAddedKey] = useState<string | null>(null);
  const [lastAddedNonce, setLastAddedNonce] = useState(0);
  const [currency, setCurrency] = useState<CurrencyCode>(loadInitialCurrency);
  const [savedPrintIds, setSavedPrintIds] = useState<number[]>(loadInitialSaved);
  const [orderSummary, setOrderSummary] =
    useState<OrderCalculationResult | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);

  const debounceTimerRef = useRef<number | null>(null);
  const syncedUserIdRef = useRef<string | null>(null);
  const savedPrintIdsRef = useRef<number[]>(savedPrintIds);
  savedPrintIdsRef.current = savedPrintIds;

  // Sync saved prints with Neon PostgreSQL when user logs in
  useEffect(() => {
    if (!user) {
      syncedUserIdRef.current = null;
      return;
    }

    if (syncedUserIdRef.current === user.id) {
      return;
    }
    syncedUserIdRef.current = user.id;

    let active = true;
    authApi
      .syncSavedPrints(savedPrintIdsRef.current)
      .then((res) => {
        if (active && Array.isArray(res.savedPrintIds)) {
          setSavedPrintIds(res.savedPrintIds);
        }
      })
      .catch((err) => {
        console.warn('Could not sync saved prints with account:', err);
      });

    return () => {
      active = false;
    };
  }, [user]);

  // Sync live catalog & exchange rates from Backend (Neon PostgreSQL)
  useEffect(() => {
    let active = true;

    async function syncCatalog() {
      const [printsResult, currenciesResult] = await Promise.allSettled([
        printApi.getAll(),
        currencyApi.getAll(),
      ]);

      if (!active) return;

      let syncedAny = false;

      if (
        printsResult.status === 'fulfilled' &&
        Array.isArray(printsResult.value) &&
        printsResult.value.length > 0
      ) {
        const enriched = printsResult.value.map((p) => {
          const fallback = PRINTS.find((fp) => fp.id === p.id);
          return {
            ...p,
            category: p.category ?? fallback?.category ?? 'trai-cay',
          };
        });
        setPrints(enriched);
        syncedAny = true;
      }

      if (
        currenciesResult.status === 'fulfilled' &&
        Array.isArray(currenciesResult.value) &&
        currenciesResult.value.length > 0
      ) {
        const nextMap: CurrencyRateMap = { ...CURRENCIES };
        for (const c of currenciesResult.value) {
          if (CURRENCY_ORDER.includes(c.code)) {
            nextMap[c.code] = { symbol: c.symbol, rate: c.rate };
          }
        }
        setCurrencies(nextMap);
        syncedAny = true;
      }

      setIsCatalogSynced(syncedAny);
    }

    syncCatalog();
    return () => {
      active = false;
    };
  }, []);

  // Persist bag, saved prints, and currency to localStorage
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.bag, bagItems);
  }, [bagItems]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.saved, savedPrintIds);
  }, [savedPrintIds]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.currency, currency);
  }, [currency]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.recentOrders, recentOrderCodes);
  }, [recentOrderCodes]);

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
        console.warn(
          'Backend order calculation error, using client fallback:',
          err,
        );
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

  const openCheckout = useCallback(() => {
    setBagOpen(false);
    setCheckoutOpen(true);
  }, []);

  const closeCheckout = useCallback(() => {
    setCheckoutOpen(false);
  }, []);

  const recordOrderCode = useCallback((orderCode: string) => {
    const normalized = orderCode.trim().toUpperCase();
    if (!normalized) return;
    setRecentOrderCodes((prev) =>
      [normalized, ...prev.filter((c) => c !== normalized)].slice(0, 10),
    );
  }, []);

  const cycleCurrency = useCallback(() => {
    setCurrency((prev) => {
      const idx = CURRENCY_ORDER.indexOf(prev);
      return CURRENCY_ORDER[(idx + 1) % CURRENCY_ORDER.length];
    });
  }, []);

  const toggleSavePrint = useCallback(
    (printId: number) => {
      setSavedPrintIds((prev) =>
        prev.includes(printId)
          ? prev.filter((id) => id !== printId)
          : [...prev, printId],
      );

      if (isAuthenticated) {
        authApi
          .toggleSavedPrint(printId)
          .then((res) => {
            if (Array.isArray(res.savedPrintIds)) {
              setSavedPrintIds(res.savedPrintIds);
            }
          })
          .catch((err) => {
            console.warn('Could not persist saved print toggle:', err);
          });
      }
    },
    [isAuthenticated],
  );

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
      prints,
      currencies,
      isCatalogSynced,
      bagItems,
      bagOpen,
      checkoutOpen,
      recentOrderCodes,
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
      openCheckout,
      closeCheckout,
      recordOrderCode,
      cycleCurrency,
      setCurrency,
      toggleSavePrint,
      isPrintSaved,
    }),
    [
      prints,
      currencies,
      isCatalogSynced,
      bagItems,
      bagOpen,
      checkoutOpen,
      recentOrderCodes,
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
      openCheckout,
      closeCheckout,
      recordOrderCode,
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
