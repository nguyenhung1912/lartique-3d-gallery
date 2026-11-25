import React, { useEffect, useRef, useState } from 'react';
import { CurrencyRateMap } from '../../context/ShopContext';
import { CURRENCIES, CurrencyCode, PRINTS, PrintItem } from '../../data/prints';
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
  savedCount: number;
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
  savedCount,
  onSelectPrint,
  onGoGallery,
  onGoList,
  onOpenSearch,
  onSelectCurrency,
  onOpenSection,
}: ListViewProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(prints.length / PRINTS_PER_PAGE));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIdx = (currentPage - 1) * PRINTS_PER_PAGE;
  const endIdx = Math.min(startIdx + PRINTS_PER_PAGE, prints.length);
  const visiblePrints = prints.slice(startIdx, endIdx);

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
      aria-label="Mùa Nắng Hạ — Tất cả tác phẩm"
    >
      <div className="list-inner">
        <div className="list-header-row">
          <h2 className="list-heading">MÙA NẮNG HẠ — TẤT CẢ TÁC PHẨM</h2>
          <div className="list-count-meta" data-testid="list-pagination-summary">
            Hiển thị {prints.length === 0 ? 0 : startIdx + 1}–{endIdx} /{' '}
            {prints.length} tác phẩm · Trang {currentPage}/{totalPages}
          </div>
        </div>

        <div className="list-grid" data-testid="list-grid">
          {visiblePrints.map((print) => (
            <ListCard
              key={print.id}
              printId={print.id}
              title={print.title}
              artist={print.artist}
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
  priceText: string;
  tabIndex: number;
  onSelect: (printId: number, rect: ProjectedRect) => void;
}

function ListCard({
  printId,
  title,
  artist,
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
      aria-label={`Mở tác phẩm ${title} của ${artist}, ${priceText}`}
    >
      <PrintCrop ref={imgRef} printId={printId} className="print-card-img-wrap" />
      <span className="print-card-title">{title}</span>
      <span className="print-card-artist">{artist}</span>
      <span className="print-card-price">{priceText}</span>
    </button>
  );
}
