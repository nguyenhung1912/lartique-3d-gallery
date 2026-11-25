import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { ProjectedRect } from '../../scene/GalleryScene';
import { formatMoney } from '../../utils/galleryMath';
import { NavSectionModal } from '../layout/NavBar';
import { PrintCrop } from '../print/PrintCrop';
import { SiteFooter } from '../layout/SiteFooter';

const PRINTS_PER_PAGE = 10;

interface ListViewProps {
  isOpen: boolean;
  prints?: readonly PrintItem[];
  currencies?: CurrencyRateMap;
  currency: CurrencyCode;
  selectedCategory: PrintCategoryFilter;
  savedCount: number;
  onSelectCategory: (category: PrintCategoryFilter) => void;
  onSelectPrint: (printId: number, startRect: ProjectedRect) => void;
  onGoGallery: () => void;
  onGoList: () => void;
  onOpenSearch: () => void;
  onSelectCurrency: (currency: CurrencyCode) => void;
  onOpenSection: (section: NavSectionModal) => void;
}

export function ListView({
  isOpen,
  prints = PRINTS,
  currencies = CURRENCIES,
  currency,
  selectedCategory,
  savedCount,
  onSelectCategory,
  onSelectPrint,
  onGoGallery,
  onGoList,
  onOpenSearch,
  onSelectCurrency,
  onOpenSection,
}: ListViewProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const safeCategory: PrintCategoryFilter =
    typeof selectedCategory === 'string' &&
    (selectedCategory === 'all' ||
      PRINT_CATEGORIES.some((c) => c.id === selectedCategory))
      ? selectedCategory
      : 'all';

  const filteredPrints = useMemo(() => {
    if (safeCategory === 'all') return prints;
    return prints.filter((p) => p.category === safeCategory);
  }, [prints, safeCategory]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredPrints.length / PRINTS_PER_PAGE),
  );

  // Reset to page 1 when category changes
  useEffect(() => {
    setCurrentPage(1);
  }, [safeCategory]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIdx = (currentPage - 1) * PRINTS_PER_PAGE;
  const endIdx = Math.min(startIdx + PRINTS_PER_PAGE, filteredPrints.length);
  const visiblePrints = filteredPrints.slice(startIdx, endIdx);

  const activeCategoryInfo =
    safeCategory === 'all'
      ? null
      : PRINT_CATEGORIES.find((c) => c.id === safeCategory) ?? null;

  const handleGoPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setCurrentPage(clamped);
    sectionRef.current?.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    });
  };

  return (
    <section
      id="list"
      ref={sectionRef}
      className={isOpen ? 'is-open' : ''}
      aria-hidden={!isOpen}
      inert={!isOpen}
      aria-label="Mùa Nắng Hạ — Danh sách tác phẩm"
    >
      <div className="list-inner">
        <div className="list-header-row">
          <div>
            <h2 className="list-heading">
              {activeCategoryInfo
                ? `MÙA NẮNG HẠ — ${activeCategoryInfo.label.toUpperCase()}`
                : 'MÙA NẮNG HẠ — TẤT CẢ TÁC PHẨM'}
            </h2>
            {activeCategoryInfo && (
              <p className="list-category-subtitle">
                {activeCategoryInfo.description}
              </p>
            )}
          </div>
          <div className="list-count-meta" data-testid="list-pagination-summary">
            Hiển thị {filteredPrints.length === 0 ? 0 : startIdx + 1}–{endIdx} /{' '}
            {filteredPrints.length} tác phẩm · Trang {currentPage}/{totalPages}
          </div>
        </div>

        <div
          className="category-filter-bar"
          role="tablist"
          aria-label="Lọc tác phẩm theo danh mục"
          data-testid="category-filter-bar"
        >
          <button
            type="button"
            role="tab"
            aria-selected={safeCategory === 'all'}
            className={`category-pill ${safeCategory === 'all' ? 'is-active' : ''}`}
            onClick={() => onSelectCategory('all')}
            tabIndex={isOpen ? 0 : -1}
            data-testid="category-tab-all"
          >
            <span>Tất cả</span>
            <span className="category-pill-count">{prints.length}</span>
          </button>

          {PRINT_CATEGORIES.map((cat) => {
            const count = prints.filter((p) => p.category === cat.id).length;
            const isSelected = safeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`category-pill ${isSelected ? 'is-active' : ''}`}
                onClick={() => onSelectCategory(cat.id)}
                tabIndex={isOpen ? 0 : -1}
                data-testid={`category-tab-${cat.id}`}
              >
                <span>{cat.label}</span>
                <span className="category-pill-count">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="list-grid" data-testid="list-grid">
          {visiblePrints.map((print) => (
            <ListCard
              key={print.id}
              printId={print.id}
              title={print.title}
              artist={print.artist}
              categoryLabel={getCategoryLabel(print.category)}
              priceText={formatMoney(print.price, currency, false, currencies)}
              tabIndex={isOpen ? 0 : -1}
              onSelect={onSelectPrint}
            />
          ))}
        </div>

        {totalPages > 1 && (
          <nav
            className="list-pagination"
            aria-label="Phân trang danh sách tác phẩm"
            data-testid="list-pagination"
          >
            <button
              type="button"
              className="pagination-btn"
              onClick={() => handleGoPage(currentPage - 1)}
              disabled={currentPage <= 1}
              tabIndex={isOpen ? 0 : -1}
              data-testid="pagination-prev"
            >
              ← Trang trước
            </button>

            <div className="pagination-pages">
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                (pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    className={`pagination-page-btn ${
                      pageNum === currentPage ? 'is-active' : ''
                    }`}
                    aria-current={pageNum === currentPage ? 'page' : undefined}
                    onClick={() => handleGoPage(pageNum)}
                    tabIndex={isOpen ? 0 : -1}
                    data-testid={`pagination-page-${pageNum}`}
                  >
                    {pageNum}
                  </button>
                ),
              )}
            </div>

            <button
              type="button"
              className="pagination-btn"
              onClick={() => handleGoPage(currentPage + 1)}
              disabled={currentPage >= totalPages}
              tabIndex={isOpen ? 0 : -1}
              data-testid="pagination-next"
            >
              Trang sau →
            </button>
          </nav>
        )}
      </div>

      <SiteFooter
        currency={currency}
        printsCount={prints.length}
        savedCount={savedCount}
        isVisible={isOpen}
        onGoGallery={onGoGallery}
        onGoList={onGoList}
        onSelectCategory={onSelectCategory}
        onOpenSearch={onOpenSearch}
        onSelectCurrency={onSelectCurrency}
        onOpenSection={onOpenSection}
        onScrollTop={() =>
          sectionRef.current?.scrollTo({
            top: 0,
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
              ? 'auto'
              : 'smooth',
          })
        }
      />
    </section>
  );
}

interface ListCardProps {
  printId: number;
  title: string;
  artist: string;
  categoryLabel: string;
  priceText: string;
  tabIndex: number;
  onSelect: (printId: number, rect: ProjectedRect) => void;
}

function ListCard({
  printId,
  title,
  artist,
  categoryLabel,
  priceText,
  tabIndex,
  onSelect,
}: ListCardProps) {
  const imgRef = useRef<HTMLDivElement | null>(null);

  const handleClick = () => {
    const rect = imgRef.current?.getBoundingClientRect();
    onSelect(
      printId,
      rect
        ? {
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
          }
        : { left: 100, top: 100, width: 168, height: 224 },
    );
  };

  return (
    <button
      type="button"
      className="print-card"
      onClick={handleClick}
      tabIndex={tabIndex}
      aria-label={`Mở tác phẩm ${title} của ${artist}, ${categoryLabel}, ${priceText}`}
    >
      <PrintCrop ref={imgRef} printId={printId} className="print-card-img-wrap" />
      <span className="print-card-category">{categoryLabel}</span>
      <span className="print-card-title">{title}</span>
      <span className="print-card-artist">{artist}</span>
      <span className="print-card-price">{priceText}</span>
    </button>
  );
}
