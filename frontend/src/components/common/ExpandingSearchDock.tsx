import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Search, X } from 'lucide-react';
import { CurrencyRateMap } from '../../context/ShopContext';
import {
  CURRENCIES,
  CurrencyCode,
  getCategoryLabel,
  PRINT_CATEGORIES,
  PrintCategoryFilter,
  PRINTS,
  PrintItem,
} from '../../data/prints';
import { formatMoney } from '../../utils/galleryMath';
import { PrintCrop } from '../print/PrintCrop';

export interface ExpandingSearchDockProps {
  prints?: readonly PrintItem[];
  currencies?: CurrencyRateMap;
  currency: CurrencyCode;
  isExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  onSearch?: (query: string) => void;
  onSelectPrint?: (printId: number) => void;
  onSelectCategory?: (category: PrintCategoryFilter) => void;
  placeholder?: string;
}

export function ExpandingSearchDock({
  prints = PRINTS,
  currencies = CURRENCIES,
  currency,
  isExpanded: controlledExpanded,
  onExpandedChange,
  onSearch,
  onSelectPrint,
  onSelectCategory,
  placeholder = 'Tìm tranh, họa sĩ, danh mục…',
}: ExpandingSearchDockProps) {
  const [internalExpanded, setInternalExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 820 : false,
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const mql = window.matchMedia('(max-width: 819px)');
    const sync = () => setIsMobileViewport(mql.matches);
    sync();
    mql.addEventListener?.('change', sync);
    return () => mql.removeEventListener?.('change', sync);
  }, []);

  const isExpanded =
    controlledExpanded !== undefined ? controlledExpanded : internalExpanded;

  const setExpanded = (next: boolean) => {
    if (controlledExpanded === undefined) {
      setInternalExpanded(next);
    }
    onExpandedChange?.(next);
  };

  useEffect(() => {
    if (isExpanded) {
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
    setQuery('');
    return undefined;
  }, [isExpanded]);

  useEffect(() => {
    if (!isExpanded) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setExpanded(false);
        setQuery('');
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExpanded(false);
        setQuery('');
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExpanded]);

  const normalized = query.trim().toLowerCase();

  const matches = useMemo(() => {
    return prints.filter((p) => {
      if (!normalized) return true;
      const catLabel = getCategoryLabel(p.category).toLowerCase();
      return (
        p.title.toLowerCase().includes(normalized) ||
        p.artist.toLowerCase().includes(normalized) ||
        catLabel.includes(normalized) ||
        String(p.year).includes(normalized)
      );
    });
  }, [prints, normalized]);

  const handleExpand = () => {
    setExpanded(true);
  };

  const handleCollapse = () => {
    setExpanded(false);
    setQuery('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (onSearch && trimmed) {
      onSearch(trimmed);
    }
    if (matches.length === 1 && onSelectPrint) {
      const targetId = matches[0].id;
      handleCollapse();
      onSelectPrint(targetId);
    } else if (matches.length > 0 && trimmed && onSelectPrint) {
      const targetId = matches[0].id;
      handleCollapse();
      onSelectPrint(targetId);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`search-dock-wrap relative ${isExpanded ? 'is-expanded' : ''}`}
    >
      <AnimatePresence>
        {isExpanded && isMobileViewport && (
          <motion.div
            key="mobile-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="search-dock-mobile-scrim"
            onClick={handleCollapse}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {!isExpanded ? (
          <motion.button
            key="icon"
            type="button"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={handleExpand}
            className="search-dock-trigger"
            aria-label="Tìm kiếm tác phẩm (⌘K)"
            title="Tìm kiếm tác phẩm (⌘K)"
            data-testid="search-dock-trigger"
          >
            <Search className="h-[17px] w-[17px]" strokeWidth={1.85} />
          </motion.button>
        ) : (
          <motion.form
            key="input"
            initial={
              isMobileViewport
                ? { opacity: 0, y: -8, scale: 0.96 }
                : { width: 40, opacity: 0 }
            }
            animate={
              isMobileViewport
                ? { opacity: 1, y: 0, scale: 1 }
                : { width: 300, opacity: 1 }
            }
            exit={
              isMobileViewport
                ? { opacity: 0, y: -8, scale: 0.96 }
                : { width: 40, opacity: 0 }
            }
            transition={{
              type: 'spring',
              stiffness: 320,
              damping: 30,
            }}
            onSubmit={handleSubmit}
            className="search-dock-form relative"
            data-testid="search-dock-form"
          >
            <motion.div
              initial={{ backdropFilter: 'blur(0px)' }}
              animate={{ backdropFilter: 'blur(12px)' }}
              className="search-dock-pill"
            >
              <div className="search-dock-icon-left" aria-hidden="true">
                <Search className="h-4 w-4" strokeWidth={1.85} />
              </div>
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={placeholder}
                autoFocus
                aria-label="Tìm kiếm tác phẩm, họa sĩ hoặc danh mục"
                className="search-dock-input"
                data-testid="search-dock-input"
              />
              <motion.button
                type="button"
                onClick={handleCollapse}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                className="search-dock-close"
                aria-label="Thu gọn tìm kiếm"
                data-testid="search-dock-close"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </motion.button>
            </motion.div>
          </motion.form>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            key="results-dropdown"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="search-dock-dropdown"
            role="region"
            aria-label="Kết quả tìm kiếm tác phẩm"
            data-testid="search-dock-dropdown"
          >
            <div className="search-dock-cats">
              <button
                type="button"
                className="search-dock-cat-chip"
                onClick={() => {
                  handleCollapse();
                  onSelectCategory?.('all');
                }}
              >
                Tất cả ({prints.length})
              </button>
              {PRINT_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className="search-dock-cat-chip"
                  onClick={() => {
                    handleCollapse();
                    onSelectCategory?.(cat.id);
                  }}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="search-dock-list">
              {matches.length === 0 ? (
                <p className="search-dock-empty">
                  Không tìm thấy tác phẩm nào khớp với “{query}”.
                </p>
              ) : (
                matches.slice(0, 7).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="search-dock-item"
                    onClick={() => {
                      handleCollapse();
                      onSelectPrint?.(p.id);
                    }}
                  >
                    <PrintCrop
                      printId={p.id}
                      style={{
                        width: 38,
                        aspectRatio: '3 / 4',
                        flexShrink: 0,
                        borderRadius: 3,
                      }}
                    />
                    <div className="search-dock-item-info">
                      <div className="search-dock-item-title">{p.title}</div>
                      <div className="search-dock-item-meta">
                        {p.artist} · {getCategoryLabel(p.category)}
                      </div>
                    </div>
                    <div className="search-dock-item-price">
                      {formatMoney(p.price, currency, false, currencies)}
                    </div>
                  </button>
                ))
              )}
            </div>

            {matches.length > 7 && (
              <button
                type="button"
                className="search-dock-view-all"
                onClick={() => {
                  handleCollapse();
                  onSelectCategory?.('all');
                }}
              >
                Xem toàn bộ {matches.length} tác phẩm trong Cửa hàng →
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
