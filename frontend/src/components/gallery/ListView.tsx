import React, { useRef } from 'react';
import { CurrencyRateMap } from '../../context/ShopContext';
import { CURRENCIES, CurrencyCode, PRINTS, PrintItem } from '../../data/prints';
import { ProjectedRect } from '../../scene/GalleryScene';
import { formatMoney } from '../../utils/galleryMath';
import { NavSectionModal } from '../layout/NavBar';
import { PrintCrop } from '../print/PrintCrop';
import { SiteFooter } from '../layout/SiteFooter';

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

  return (
    <section
      id="list"
      ref={sectionRef}
      className={isOpen ? 'is-open' : ''}
      aria-hidden={!isOpen}
      inert={!isOpen}
      aria-label="Citrus Season — Tất cả tác phẩm"
    >
      <div className="list-inner">
        <h2 className="list-heading">CITRUS SEASON — TẤT CẢ TÁC PHẨM</h2>
        <div className="list-grid">
          {prints.map((print) => (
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
