import React, { useEffect, useRef, useState } from 'react';
import {
  ACCORDIONS,
  CURRENCIES,
  CurrencyCode,
  FRAME_OPTIONS,
  FrameOptionId,
  getCategoryLabel,
  PAPER_OPTIONS,
  PaperOption,
  PrintCategoryFilter,
  PRINTS,
  PrintItem,
  SIGNATURE_OPTIONS,
  SignatureOption,
  SIZE_OPTIONS,
  SizeOption,
} from '../../data/prints';
import { CurrencyRateMap } from '../../context/ShopContext';
import { formatMoney, getCollectionPrintIds } from '../../utils/galleryMath';
import { ProjectedRect } from '../../scene/GalleryScene';
import { BookmarkIcon, CubeIcon } from '../common/Icons';
import { NavSectionModal } from '../layout/NavBar';
import { PrintCrop } from './PrintCrop';
import { RoomPreview, RoomSceneId } from './RoomPreview';
import { SiteFooter } from '../layout/SiteFooter';

interface PrintPageProps {
  isOpen: boolean;
  printId: number;
  prints?: readonly PrintItem[];
  currencies?: CurrencyRateMap;
  currency: CurrencyCode;
  isFlying: boolean;
  detailsShown: boolean;
  isSaved: boolean;
  heroFrameRef: React.RefObject<HTMLDivElement | null>;
  sectionRef: React.RefObject<HTMLElement | null>;
  onAddToBag: (config: {
    printId: number;
    paper: PaperOption;
    size: SizeOption;
    signature: SignatureOption;
    frame: FrameOptionId;
    quantity: number;
    unitPrice: number;
    originPoint?: { x: number; y: number };
  }) => void;
  onBuyNow?: (config: {
    printId: number;
    paper: PaperOption;
    size: SizeOption;
    signature: SignatureOption;
    frame: FrameOptionId;
    quantity: number;
    unitPrice: number;
  }) => void;
  onSelectCollectionPrint: (printId: number, startRect: ProjectedRect) => void;
  onViewInRoom: (printId: number) => void;
  onToggleSave: (printId: number) => void;
  savedCount: number;
  onGoGallery: () => void;
  onGoList: () => void;
  onSelectCategory?: (category: PrintCategoryFilter) => void;
  onOpenSearch: () => void;
  onSelectCurrency: (currency: CurrencyCode) => void;
  onOpenSection: (section: NavSectionModal) => void;
}

export function PrintPage({
  isOpen,
  printId,
  prints = PRINTS,
  currencies = CURRENCIES,
  currency,
  isFlying,
  detailsShown,
  isSaved,
  heroFrameRef,
  sectionRef,
  onAddToBag,
  onBuyNow,
  onSelectCollectionPrint,
  onViewInRoom,
  onToggleSave,
  savedCount,
  onGoGallery,
  onGoList,
  onSelectCategory,
  onOpenSearch,
  onSelectCurrency,
  onOpenSection,
}: PrintPageProps) {
  const print = prints.find((p) => p.id === printId) ?? prints[0] ?? PRINTS[0];

  const [paper, setPaper] = useState<PaperOption>(PAPER_OPTIONS[0]);
  const [size, setSize] = useState<SizeOption>(SIZE_OPTIONS[0]);
  const [signature, setSignature] = useState<SignatureOption>(SIGNATURE_OPTIONS[0]);
  const [frame, setFrame] = useState<FrameOptionId>(FRAME_OPTIONS[0].id);
  const [roomScene, setRoomScene] = useState<RoomSceneId>('wall');
  const [frameSwitching, setFrameSwitching] = useState(false);
  const [savePulseNonce, setSavePulseNonce] = useState(0);
  const [justAdded, setJustAdded] = useState(false);
  const [quantity, setQuantity] = useState<number>(1);
  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({});
  const bodyRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const frameSwitchTimerRef = useRef<number | null>(null);
  const addedTimerRef = useRef<number | null>(null);

  const selectedFrameOption =
    FRAME_OPTIONS.find((f) => f.id === frame) ?? FRAME_OPTIONS[0];
  const unitPrice = print.price + selectedFrameOption.extraPrice;

  const heroFrameClass =
    frame === 'Classic Frame'
      ? 'frame-preview-classic'
      : frame === 'Framed Canvas'
        ? 'frame-preview-canvas'
        : 'frame-preview-unframed';

  // Reset quantity and room view when switching prints
  useEffect(() => {
    setQuantity(1);
    setRoomScene('wall');
  }, [printId]);

  useEffect(() => {
    return () => {
      if (frameSwitchTimerRef.current !== null) {
        window.clearTimeout(frameSwitchTimerRef.current);
      }
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const handleSelectFrame = (nextFrame: FrameOptionId) => {
    if (nextFrame === frame) return;
    setFrame(nextFrame);
    setFrameSwitching(true);
    if (frameSwitchTimerRef.current !== null) {
      window.clearTimeout(frameSwitchTimerRef.current);
    }
    frameSwitchTimerRef.current = window.setTimeout(() => {
      setFrameSwitching(false);
      frameSwitchTimerRef.current = null;
    }, 360);
  };

  const handleToggleSaveClick = () => {
    setSavePulseNonce((n) => n + 1);
    onToggleSave(print.id);
  };

  const handleAddToBagClick = () => {
    const artEl =
      heroFrameRef.current ??
      sectionRef.current?.querySelector<HTMLElement>('.room-art-frame');
    const rect = artEl?.getBoundingClientRect();
    const originPoint =
      rect && rect.width > 0
        ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        : undefined;

    onAddToBag({
      printId: print.id,
      paper,
      size,
      signature,
      frame,
      quantity,
      unitPrice,
      originPoint,
    });
    setJustAdded(true);
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current);
    }
    addedTimerRef.current = window.setTimeout(() => {
      setJustAdded(false);
      addedTimerRef.current = null;
    }, 1350);
  };

  const toggleAccordion = (id: string) => {
    setOpenAccordions((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const collectionIds = getCollectionPrintIds(print.id);

  return (
    <section
      id="page"
      ref={sectionRef}
      className={isOpen ? 'is-open' : ''}
      aria-hidden={!isOpen}
      inert={!isOpen}
      aria-label={`${print.title} — chi tiết tác phẩm`}
    >
      <div className="page-wrap">
        <div className="page-left">
          <RoomPreview
            printId={print.id}
            frame={frame}
            size={size}
            roomScene={roomScene}
            frameSwitching={frameSwitching}
            isFlying={isFlying}
            detailsShown={detailsShown}
            isOpen={isOpen}
            heroFrameRef={heroFrameRef}
            onSelectRoom={setRoomScene}
          />

          <div
            className={`page-meta-row page-details-fade ${detailsShown ? 'is-shown' : ''}`}
          >
            <span>1/1</span>
            <button
              type="button"
              className="page-meta-btn"
              onClick={() => onViewInRoom(print.id)}
              tabIndex={isOpen ? 0 : -1}
            >
              <CubeIcon className="page-meta-icon" />
              <span>Xem trong phòng 3D</span>
            </button>
            <button
              type="button"
              className={`page-meta-btn save-bookmark-btn ${isSaved ? 'is-saved' : ''}`}
              onClick={handleToggleSaveClick}
              aria-label={isSaved ? 'Bỏ lưu tác phẩm' : 'Lưu tác phẩm'}
              aria-pressed={isSaved}
              tabIndex={isOpen ? 0 : -1}
            >
              <span
                key={savePulseNonce}
                className={`save-bookmark-icon-wrap ${savePulseNonce > 0 ? 'is-pulsing' : ''}`}
              >
                <BookmarkIcon className="page-meta-icon" filled={isSaved} />
              </span>
              <span className="save-bookmark-label">
                {isSaved ? 'Đã lưu' : 'Lưu tranh'}
              </span>
            </button>
          </div>
        </div>

        <div
          className={`page-right page-details-fade ${detailsShown ? 'is-shown' : ''}`}
        >
          <button
            type="button"
            className="page-category-badge"
            onClick={() => onSelectCategory?.(print.category)}
            tabIndex={isOpen ? 0 : -1}
          >
            {getCategoryLabel(print.category)}
          </button>
          <h2 className="page-title">{print.title}</h2>
          <p className="page-artist">{print.artist}</p>
          <p className="page-desc">{print.description}</p>
          <p className="page-price">
            {formatMoney(unitPrice, currency, true, currencies)}
          </p>
          <p className="page-tax">
            Giá đã bao gồm VAT. Phí vận chuyển được tính khi thanh toán.
          </p>

          <div className="option-groups">
            <div>
              <div className="option-label">
                <span>Chất liệu giấy</span>
                <span className="option-label-val">{paper}</span>
              </div>
              <div className="chip-row" role="radiogroup" aria-label="Chất liệu giấy">
                {PAPER_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    role="radio"
                    aria-checked={paper === opt}
                    className={`chip-btn ${paper === opt ? 'is-selected' : ''}`}
                    onClick={() => setPaper(opt)}
                    tabIndex={isOpen ? 0 : -1}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="option-label">
                <span>Kích thước</span>
                <span className="option-label-val">{size}</span>
              </div>
              <div className="chip-row" role="radiogroup" aria-label="Kích thước">
                {SIZE_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    role="radio"
                    aria-checked={size === opt}
                    className={`chip-btn ${size === opt ? 'is-selected' : ''}`}
                    onClick={() => setSize(opt)}
                    tabIndex={isOpen ? 0 : -1}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="option-label">
                <span>Chữ ký</span>
                <span className="option-label-val">{signature}</span>
              </div>
              <div className="chip-row" role="radiogroup" aria-label="Chữ ký">
                {SIGNATURE_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    role="radio"
                    aria-checked={signature === opt}
                    className={`chip-btn ${signature === opt ? 'is-selected' : ''}`}
                    onClick={() => setSignature(opt)}
                    tabIndex={isOpen ? 0 : -1}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="option-label">
                <span>Khung tranh</span>
                <span className="option-label-val">
                  {selectedFrameOption.label}
                  {selectedFrameOption.extraPrice > 0
                    ? ` (+${formatMoney(selectedFrameOption.extraPrice, currency, false, currencies)})`
                    : ''}
                </span>
              </div>
              <div className="frame-chip-row" role="radiogroup" aria-label="Khung tranh">
                {FRAME_OPTIONS.map((opt) => {
                  const thumbClass =
                    opt.id === 'Classic Frame'
                      ? 'frame-thumb frame-thumb-classic'
                      : opt.id === 'Framed Canvas'
                        ? 'frame-thumb frame-thumb-canvas'
                        : 'frame-thumb';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={frame === opt.id}
                      className={`frame-chip-btn ${frame === opt.id ? 'is-selected' : ''}`}
                      onClick={() => handleSelectFrame(opt.id)}
                      tabIndex={isOpen ? 0 : -1}
                    >
                      <span className="frame-thumb-wrap">
                        <PrintCrop printId={print.id} className={thumbClass} />
                      </span>
                      <span className="frame-chip-label">
                        {opt.label}
                        {opt.extraPrice > 0
                          ? ` (+${formatMoney(opt.extraPrice, currency, false, currencies)})`
                          : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="buy-row">
            <div className="qty-stepper" aria-label="Số lượng">
              <button
                type="button"
                className="qty-btn"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                aria-label="Giảm số lượng"
                tabIndex={isOpen ? 0 : -1}
              >
                −
              </button>
              <span data-testid="page-qty">{quantity}</span>
              <button
                type="button"
                className="qty-btn"
                onClick={() => setQuantity((q) => Math.min(9, q + 1))}
                disabled={quantity >= 9}
                aria-label="Tăng số lượng"
                tabIndex={isOpen ? 0 : -1}
              >
                +
              </button>
            </div>

            <button
              type="button"
              className={`add-bag-btn ${justAdded ? 'is-added' : ''}`}
              onClick={handleAddToBagClick}
              tabIndex={isOpen ? 0 : -1}
            >
              {justAdded ? 'ĐÃ THÊM VÀO GIỎ ✓' : 'THÊM VÀO GIỎ HÀNG'}
            </button>
          </div>

          {onBuyNow && (
            <button
              type="button"
              className="buy-now-btn"
              data-testid="buy-now-btn"
              onClick={() =>
                onBuyNow({
                  printId: print.id,
                  paper,
                  size,
                  signature,
                  frame,
                  quantity,
                  unitPrice,
                })
              }
              tabIndex={isOpen ? 0 : -1}
            >
              MUA NGAY
            </button>
          )}

          <div className="accordions">
            {ACCORDIONS.map((acc) => {
              const expanded = Boolean(openAccordions[acc.id]);
              const bodyEl = bodyRefs.current[acc.id];
              const maxHeight = expanded
                ? `${Math.max(120, bodyEl?.scrollHeight ?? 140)}px`
                : '0px';
              return (
                <div
                  key={acc.id}
                  className={`accordion-item ${expanded ? 'is-open' : ''}`}
                >
                  <button
                    type="button"
                    className="accordion-trigger"
                    aria-expanded={expanded}
                    onClick={() => toggleAccordion(acc.id)}
                    tabIndex={isOpen ? 0 : -1}
                  >
                    <span>{acc.title}</span>
                    <span className="accordion-plus" aria-hidden="true">
                      +
                    </span>
                  </button>
                  <div
                    className="accordion-body-wrap"
                    style={{ maxHeight }}
                  >
                    <div
                      ref={(el) => {
                        bodyRefs.current[acc.id] = el;
                      }}
                      className="accordion-body"
                    >
                      {acc.body}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div
        className={`collection-band page-details-fade ${detailsShown ? 'is-shown' : ''}`}
      >
        <h3 className="collection-heading">KHÁM PHÁ TRỌN BỘ SƯU TẬP</h3>
        <div className="collection-row">
          {collectionIds.map((cid) => {
            const cardPrint = prints.find((p) => p.id === cid) ?? PRINTS[cid];
            if (!cardPrint) return null;
            return (
              <CollectionCard
                key={cid}
                printId={cid}
                title={cardPrint.title}
                artist={cardPrint.artist}
                priceText={formatMoney(cardPrint.price, currency, false, currencies)}
                tabIndex={isOpen ? 0 : -1}
                onSelect={onSelectCollectionPrint}
              />
            );
          })}
        </div>
      </div>

      <SiteFooter
        currency={currency}
        printsCount={prints.length}
        savedCount={savedCount}
        isVisible={isOpen}
        extraClassName={`page-details-fade ${detailsShown ? 'is-shown' : ''}`}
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

interface CollectionCardProps {
  printId: number;
  title: string;
  artist: string;
  priceText: string;
  tabIndex: number;
  onSelect: (printId: number, rect: ProjectedRect) => void;
}

function CollectionCard({
  printId,
  title,
  artist,
  priceText,
  tabIndex,
  onSelect,
}: CollectionCardProps) {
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
