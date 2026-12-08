import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { CurrencyRateMap } from '../../context/ShopContext';
import {
  CURRENCIES,
  CurrencyCode,
  PRINT_CATEGORIES,
  PrintCategoryFilter,
  PRINTS,
  PrintItem,
} from '../../data/prints';
import { ExpandingSearchDock } from '../common/ExpandingSearchDock';
import {
  AccountIcon,
  BagIcon,
  ChevronDownIcon,
  HeartIcon,
} from '../common/Icons';

export type NavSectionModal =
  | 'info'
  | 'auctions'
  | 'help'
  | 'account'
  | 'saved'
  | null;

interface NavBarProps {
  isSolid: boolean;
  activeView: 'gallery' | 'list' | 'page';
  prints?: readonly PrintItem[];
  currencies?: CurrencyRateMap;
  currency: CurrencyCode;
  selectedCategory: PrintCategoryFilter;
  searchExpanded: boolean;
  bagCount: number;
  bagBounceNonce?: number;
  savedCount: number;
  userFullName?: string | null;
  onGoGallery: () => void;
  onGoList: (category?: PrintCategoryFilter) => void;
  onSelectCategory: (category: PrintCategoryFilter) => void;
  onSearchExpandedChange: (expanded: boolean) => void;
  onOpenPrintFromSearch: (printId: number) => void;
  onCycleCurrency: () => void;
  onOpenBag: () => void;
  onOpenSection: (section: NavSectionModal) => void;
}

export function NavBar({
  isSolid,
  activeView,
  prints = PRINTS,
  currencies = CURRENCIES,
  currency,
  selectedCategory,
  searchExpanded,
  bagCount,
  bagBounceNonce = 0,
  savedCount,
  userFullName = null,
  onGoGallery,
  onGoList,
  onSelectCategory,
  onSearchExpandedChange,
  onOpenPrintFromSearch,
  onCycleCurrency,
  onOpenBag,
  onOpenSection,
}: NavBarProps) {
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const categoryMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (searchExpanded) {
      setMobileMenuOpen(false);
    }
  }, [searchExpanded]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!categoryMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        categoryMenuRef.current &&
        !categoryMenuRef.current.contains(event.target as Node)
      ) {
        setCategoryMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCategoryMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [categoryMenuOpen]);

  // Nav children start after the 5 masked text lines (index 5, 6, 7...)
  const delayFor = (idx: number) =>
    ({ '--reveal-delay': `${250 + idx * 60}ms` }) as React.CSSProperties;

  const countByCategory = (catId: PrintCategoryFilter) =>
    catId === 'all'
      ? prints.length
      : prints.filter((p) => p.category === catId).length;

  return (
    <header className={`nav ${isSolid ? 'is-solid' : ''}`}>
      <button
        type="button"
        className="nav-logo nav-reveal"
        style={delayFor(5)}
        onClick={onGoGallery}
        aria-label="L'ARTIQUE — quay lại phòng trưng bày"
      >
        L&apos;ARTIQUE
      </button>

      <nav
        className="nav-links nav-reveal"
        style={delayFor(6)}
        aria-label="Điều hướng chính"
      >
        <button
          type="button"
          className={`nav-link ${activeView === 'gallery' ? 'is-active' : ''}`}
          onClick={onGoGallery}
        >
          Triển lãm
        </button>
        <button
          type="button"
          className={`nav-link ${
            activeView === 'list' && selectedCategory === 'all'
              ? 'is-active'
              : ''
          }`}
          onClick={() => onGoList('all')}
        >
          Cửa hàng
        </button>

        <div ref={categoryMenuRef} className="nav-cat-wrap">
          <button
            type="button"
            className={`nav-link nav-cat-trigger ${
              categoryMenuOpen ||
              (activeView === 'list' && selectedCategory !== 'all')
                ? 'is-active'
                : ''
            }`}
            onClick={() => setCategoryMenuOpen((open) => !open)}
            aria-expanded={categoryMenuOpen}
            aria-haspopup="menu"
            data-testid="nav-category-trigger"
          >
            <span>Danh mục</span>
            <ChevronDownIcon />
          </button>

          <AnimatePresence>
            {categoryMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className="nav-cat-dropdown"
                role="menu"
                aria-label="Danh mục tác phẩm"
                data-testid="nav-category-dropdown"
              >
                <button
                  type="button"
                  role="menuitem"
                  className={`nav-cat-item ${
                    selectedCategory === 'all' && activeView === 'list'
                      ? 'is-selected'
                      : ''
                  }`}
                  onClick={() => {
                    setCategoryMenuOpen(false);
                    onSelectCategory('all');
                  }}
                >
                  <div className="nav-cat-item-top">
                    <span className="nav-cat-item-label">Tất cả tác phẩm</span>
                    <span className="nav-cat-item-count">
                      {countByCategory('all')}
                    </span>
                  </div>
                  <span className="nav-cat-item-desc">
                    Trọn bộ sưu tập Mùa Nắng Hạ
                  </span>
                </button>

                {PRINT_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    role="menuitem"
                    className={`nav-cat-item ${
                      selectedCategory === cat.id && activeView === 'list'
                        ? 'is-selected'
                        : ''
                    }`}
                    onClick={() => {
                      setCategoryMenuOpen(false);
                      onSelectCategory(cat.id);
                    }}
                    data-testid={`nav-category-item-${cat.id}`}
                  >
                    <div className="nav-cat-item-top">
                      <span className="nav-cat-item-label">{cat.label}</span>
                      <span className="nav-cat-item-count">
                        {countByCategory(cat.id)}
                      </span>
                    </div>
                    <span className="nav-cat-item-desc">{cat.description}</span>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <button
          type="button"
          className="nav-link"
          onClick={() => onOpenSection('info')}
        >
          Giới thiệu
        </button>
        <button
          type="button"
          className="nav-link"
          onClick={() => onOpenSection('auctions')}
        >
          Đấu giá
        </button>
        <button
          type="button"
          className="nav-link"
          onClick={() => onOpenSection('help')}
        >
          Hỗ trợ
        </button>
      </nav>

      <div className="nav-right nav-reveal" style={delayFor(7)}>
        <ExpandingSearchDock
          prints={prints}
          currencies={currencies}
          currency={currency}
          isExpanded={searchExpanded}
          onExpandedChange={onSearchExpandedChange}
          onSelectPrint={onOpenPrintFromSearch}
          onSelectCategory={onSelectCategory}
          placeholder="Tìm tranh, họa sĩ, danh mục…"
        />

        <button
          type="button"
          className="nav-currency"
          onClick={onCycleCurrency}
          aria-label={`Đơn vị tiền tệ ${currency}, bấm để chuyển đổi`}
        >
          <span>{currency}</span>
          <ChevronDownIcon />
        </button>

        <button
          type="button"
          className="nav-icon-btn nav-account-btn"
          onClick={() => onOpenSection('account')}
          aria-label={
            userFullName
              ? `Tài khoản: ${userFullName}`
              : 'Tài khoản nhà sưu tầm & Tra cứu đơn hàng'
          }
          title={userFullName ? `Đã đăng nhập: ${userFullName}` : 'Tài khoản'}
          data-testid="nav-account-btn"
        >
          <AccountIcon className="nav-icon-svg" />
          {userFullName && (
            <span className="nav-account-dot" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          className="nav-icon-btn nav-heart-btn"
          onClick={() => onOpenSection('saved')}
          aria-label={`Tranh đã lưu${savedCount > 0 ? ` (${savedCount})` : ''}`}
        >
          <HeartIcon className="nav-icon-svg" filled={savedCount > 0} />
        </button>

        <button
          key={bagBounceNonce > 0 ? `bag-${bagBounceNonce}` : 'bag-idle'}
          type="button"
          className={`nav-icon-btn nav-bag-btn ${bagBounceNonce > 0 ? 'is-bouncing' : ''}`}
          onClick={onOpenBag}
          aria-label={`Mở giỏ hàng${bagCount > 0 ? `, ${bagCount} sản phẩm` : ''}`}
          data-testid="nav-bag-btn"
        >
          <BagIcon className="nav-icon-svg" />
          {bagCount > 0 && (
            <span className="nav-bag-badge" data-testid="bag-badge">
              {bagCount}
            </span>
          )}
        </button>

        <button
          type="button"
          className="nav-icon-btn nav-mobile-menu-btn"
          onClick={() => setMobileMenuOpen((open) => !open)}
          aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
          aria-expanded={mobileMenuOpen}
          data-testid="mobile-menu-trigger"
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" strokeWidth={2} />
          ) : (
            <Menu className="h-5 w-5" strokeWidth={2} />
          )}
        </button>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              key="mobile-nav-scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="mobile-nav-scrim"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <motion.nav
              key="mobile-nav-panel"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="mobile-nav-panel"
              aria-label="Menu di động L'ARTIQUE"
              data-testid="mobile-nav-panel"
            >
              <div className="mobile-nav-section">
                <div className="mobile-nav-label">Khám phá</div>
                <div className="mobile-nav-links-grid">
                  <button
                    type="button"
                    className={`mobile-nav-link ${activeView === 'gallery' ? 'is-active' : ''}`}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onGoGallery();
                    }}
                  >
                    Phòng triển lãm 3D
                  </button>
                  <button
                    type="button"
                    className={`mobile-nav-link ${
                      activeView === 'list' && selectedCategory === 'all'
                        ? 'is-active'
                        : ''
                    }`}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onGoList('all');
                    }}
                  >
                    Cửa hàng ({prints.length})
                  </button>
                </div>
              </div>

              <div className="mobile-nav-section">
                <div className="mobile-nav-label">Danh mục tác phẩm</div>
                <div className="mobile-nav-cat-list">
                  {PRINT_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      className={`mobile-nav-cat-chip ${
                        activeView === 'list' && selectedCategory === cat.id
                          ? 'is-active'
                          : ''
                      }`}
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onSelectCategory(cat.id);
                      }}
                    >
                      <span>{cat.label}</span>
                      <span className="mobile-nav-cat-count">
                        {countByCategory(cat.id)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mobile-nav-section">
                <div className="mobile-nav-label">Tiện ích &amp; Studio</div>
                <div className="mobile-nav-util-row">
                  <button
                    type="button"
                    className="mobile-nav-util-btn"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenSection('account');
                    }}
                  >
                    {userFullName ? `Tài khoản: ${userFullName}` : 'Đăng nhập / Tra cứu'}
                  </button>
                  <button
                    type="button"
                    className="mobile-nav-util-btn"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenSection('saved');
                    }}
                  >
                    Đã lưu ({savedCount})
                  </button>
                  <button
                    type="button"
                    className="mobile-nav-util-btn"
                    onClick={onCycleCurrency}
                  >
                    Tiền tệ: {currency}
                  </button>
                </div>

                <div className="mobile-nav-secondary-row">
                  <button
                    type="button"
                    className="mobile-nav-secondary-link"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenSection('info');
                    }}
                  >
                    Giới thiệu
                  </button>
                  <button
                    type="button"
                    className="mobile-nav-secondary-link"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenSection('auctions');
                    }}
                  >
                    Đấu giá
                  </button>
                  <button
                    type="button"
                    className="mobile-nav-secondary-link"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenSection('help');
                    }}
                  >
                    Hỗ trợ
                  </button>
                </div>
              </div>
            </motion.nav>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
