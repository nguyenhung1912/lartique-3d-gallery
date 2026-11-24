import React, { useEffect, useRef, useState } from 'react';
import { CurrencyRateMap } from '../../context/ShopContext';
import { CURRENCIES, CurrencyCode, PRINTS, PrintItem } from '../../data/prints';
import { formatMoney } from '../../utils/galleryMath';
import { NavSectionModal } from '../layout/NavBar';
import { PrintCrop } from '../print/PrintCrop';

interface UtilityModalsProps {
  searchOpen: boolean;
  sectionModal: NavSectionModal;
  prints?: readonly PrintItem[];
  currencies?: CurrencyRateMap;
  savedPrintIds: number[];
  currency: CurrencyCode;
  onCloseSearch: () => void;
  onCloseSection: () => void;
  onOpenPrintFromModal: (printId: number) => void;
}

export function UtilityModals({
  searchOpen,
  sectionModal,
  prints = PRINTS,
  currencies = CURRENCIES,
  savedPrintIds,
  currency,
  onCloseSearch,
  onCloseSection,
  onOpenPrintFromModal,
}: UtilityModalsProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (searchOpen) {
      setQuery('');
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [searchOpen]);

  if (!searchOpen && !sectionModal) return null;

  if (searchOpen) {
    const normalized = query.trim().toLowerCase();
    const matches = prints.filter(
      (p) =>
        !normalized ||
        p.title.toLowerCase().includes(normalized) ||
        p.artist.toLowerCase().includes(normalized) ||
        String(p.year).includes(normalized),
    );

    return (
      <div
        className="modal-scrim"
        onClick={onCloseSearch}
        role="dialog"
        aria-modal="true"
        aria-label="Tìm kiếm tranh Citrus Season"
      >
        <div className="modal-card" onClick={(e) => e.stopPropagation()}>
          <div className="modal-head">
            <h2 className="modal-heading">Tìm kiếm tác phẩm</h2>
            <button
              type="button"
              className="drawer-close"
              onClick={onCloseSearch}
              aria-label="Đóng tìm kiếm"
            >
              ×
            </button>
          </div>
          <label htmlFor="zestwell-search-input" className="sr-only">
            Lọc tranh theo tên tác phẩm, họa sĩ hoặc năm sáng tác
          </label>
          <input
            id="zestwell-search-input"
            ref={inputRef}
            type="text"
            className="search-input"
            placeholder="Tìm theo tên tranh, họa sĩ hoặc năm…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div>
            {matches.length === 0 ? (
              <p className="page-desc" style={{ marginTop: 8 }}>
                Không tìm thấy tác phẩm nào khớp với “{query}”.
              </p>
            ) : (
              matches.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="search-result-btn"
                  onClick={() => {
                    onCloseSearch();
                    onOpenPrintFromModal(p.id);
                  }}
                >
                  <PrintCrop
                    printId={p.id}
                    style={{ width: 42, aspectRatio: '3 / 4', flexShrink: 0 }}
                  />
                  <div style={{ flex: 1 }}>
                    <div className="drawer-item-title">{p.title}</div>
                    <div className="drawer-item-artist">
                      {p.artist} · {p.year}
                    </div>
                  </div>
                  <div className="drawer-item-size">
                    {formatMoney(p.price, currency, false, currencies)}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  const contentMap: Record<
    Exclude<NavSectionModal, null | 'saved'>,
    { title: string; paragraphs: string[] }
  > = {
    info: {
      title: 'Zestwell — Citrus Season',
      paragraphs: [
        'Zestwell phát hành các ấn bản tranh in màu gouache giới hạn từ những họa sĩ độc lập tại Bắc Âu. Citrus Season quy tụ chín bức tĩnh vật trên bàn ngập tràn ánh nắng, trưng bày dọc hành lang mái vòm ấm áp.',
        'Mỗi bản in đều được thực hiện theo công nghệ giclée khi có đơn đặt hàng trên giấy cotton hoặc giấy mờ không axit chuẩn lưu trữ, kiểm duyệt thủ công và gửi đi từ studio của chúng tôi tại Copenhagen.',
      ],
    },
    auctions: {
      title: 'Đấu giá tại Studio',
      paragraphs: [
        'Các tác phẩm màu gouache nguyên bản trên giấy ép lạnh thuộc bộ sưu tập Citrus Season được mở đấu giá cho nhà sưu tầm vào Chủ nhật đầu tiên hằng tháng.',
        'Các bản in lưu trữ có chữ ký và đánh số luôn sẵn sàng đặt mua tại hành lang trưng bày 3D và danh mục cửa hàng.',
      ],
    },
    help: {
      title: 'Giao hàng & Bảo quản',
      paragraphs: [
        'Tranh không khung được cuộn trong giấy lụa bảo quản và gửi đi trong 3–5 ngày làm việc. Tranh có khung được giao phẳng trong thùng carton thiết kế riêng trong 7–10 ngày làm việc.',
        'Tranh không khung có thể đổi trả trong vòng 30 ngày trong ống bảo vệ nguyên bản. Tránh treo tranh in gouache dưới ánh nắng trực tiếp kéo dài.',
      ],
    },
    account: {
      title: 'Hồ sơ nhà sưu tầm',
      paragraphs: [
        'Dạo bước dọc hành lang trưng bày uốn cong, lưu lại những tác phẩm bạn yêu thích và tùy chỉnh đơn đặt in ngay trong giỏ hàng.',
        `Số tác phẩm đã lưu trong phiên này: ${savedPrintIds.length}.`,
      ],
    },
  };

  if (sectionModal === 'saved') {
    const saved = prints.filter((p) => savedPrintIds.includes(p.id));
    return (
      <div
        className="modal-scrim"
        onClick={onCloseSection}
        role="dialog"
        aria-modal="true"
        aria-label="Tranh đã lưu"
      >
        <div className="modal-card" onClick={(e) => e.stopPropagation()}>
          <div className="modal-head">
            <h2 className="modal-heading">Tranh đã lưu</h2>
            <button
              type="button"
              className="drawer-close"
              onClick={onCloseSection}
              aria-label="Đóng danh sách tranh đã lưu"
            >
              ×
            </button>
          </div>
          {saved.length === 0 ? (
            <p className="page-desc" style={{ marginTop: 0 }}>
              Chưa có tác phẩm nào được lưu. Hãy mở một bức tranh bất kỳ và bấm biểu tượng đánh dấu để lưu lại tại đây.
            </p>
          ) : (
            saved.map((p) => (
              <button
                key={p.id}
                type="button"
                className="search-result-btn"
                onClick={() => {
                  onCloseSection();
                  onOpenPrintFromModal(p.id);
                }}
              >
                <PrintCrop
                  printId={p.id}
                  style={{ width: 42, aspectRatio: '3 / 4', flexShrink: 0 }}
                />
                <div style={{ flex: 1 }}>
                  <div className="drawer-item-title">{p.title}</div>
                  <div className="drawer-item-artist">{p.artist}</div>
                </div>
                <div className="drawer-item-size">
                  {formatMoney(p.price, currency, false)}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    );
  }

  const info = contentMap[sectionModal!];

  return (
    <div
      className="modal-scrim"
      onClick={onCloseSection}
      role="dialog"
      aria-modal="true"
      aria-label={info.title}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2 className="modal-heading">{info.title}</h2>
          <button
            type="button"
            className="drawer-close"
            onClick={onCloseSection}
            aria-label={`Đóng ${info.title}`}
          >
            ×
          </button>
        </div>
        {info.paragraphs.map((text, idx) => (
          <p
            key={idx}
            className="page-desc"
            style={{ marginTop: idx === 0 ? 0 : 14, maxWidth: 'none' }}
          >
            {text}
          </p>
        ))}
      </div>
    </div>
  );
}
