import React, { useCallback, useEffect, useRef, useState } from 'react';
import { orderApi, OrderRecord } from '../../api/orderApi';
import { CurrencyRateMap } from '../../context/ShopContext';
import {
  CURRENCIES,
  CurrencyCode,
  FRAME_OPTIONS,
  PRINTS,
  PrintItem,
} from '../../data/prints';
import { formatMoney } from '../../utils/galleryMath';
import {
  buildVietQrUrl,
  formatEstimatedVnd,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../bag/CheckoutModal';
import { NavSectionModal } from '../layout/NavBar';
import { PrintCrop } from '../print/PrintCrop';

interface UtilityModalsProps {
  searchOpen: boolean;
  sectionModal: NavSectionModal;
  prints?: readonly PrintItem[];
  currencies?: CurrencyRateMap;
  savedPrintIds: number[];
  recentOrderCodes?: string[];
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
  recentOrderCodes = [],
  currency,
  onCloseSearch,
  onCloseSection,
  onOpenPrintFromModal,
}: UtilityModalsProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Order lookup state for "account" modal
  const [orderLookupCode, setOrderLookupCode] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookedUpOrder, setLookedUpOrder] = useState<OrderRecord | null>(null);
  const [confirmingPay, setConfirmingPay] = useState(false);

  const runOrderLookup = useCallback(async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      setLookupError('Vui lòng nhập mã đơn hàng (ví dụ: ZW-261125-A1B2).');
      return;
    }

    setLookupError(null);
    setLookupLoading(true);
    try {
      const order = await orderApi.getByCode(code);
      setLookedUpOrder(order);
    } catch (err) {
      setLookedUpOrder(null);
      setLookupError(
        err instanceof Error
          ? err.message
          : `Không tìm thấy đơn hàng ${code}.`,
      );
    } finally {
      setLookupLoading(false);
    }
  }, []);

  useEffect(() => {
    if (searchOpen) {
      setQuery('');
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [searchOpen]);

  useEffect(() => {
    if (sectionModal === 'account') {
      setLookupError(null);
      if (recentOrderCodes.length > 0 && !lookedUpOrder) {
        setOrderLookupCode(recentOrderCodes[0]);
        runOrderLookup(recentOrderCodes[0]);
      }
    }
  }, [sectionModal, recentOrderCodes, lookedUpOrder, runOrderLookup]);

  const handleConfirmOrderPayment = async (orderCode: string) => {
    setLookupError(null);
    setConfirmingPay(true);
    try {
      const updated = await orderApi.confirmPayment(orderCode);
      setLookedUpOrder(updated);
    } catch (err) {
      setLookupError(
        err instanceof Error
          ? err.message
          : 'Không thể xác nhận thanh toán lúc này.',
      );
    } finally {
      setConfirmingPay(false);
    }
  };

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

  if (sectionModal === 'account') {
    return (
      <div
        className="modal-scrim"
        onClick={onCloseSection}
        role="dialog"
        aria-modal="true"
        aria-label="Hồ sơ nhà sưu tầm & Tra cứu đơn hàng"
      >
        <div
          className="modal-card order-lookup-modal"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-head">
            <h2 className="modal-heading">Tra cứu đơn hàng</h2>
            <button
              type="button"
              className="drawer-close"
              onClick={onCloseSection}
              aria-label="Đóng tra cứu đơn hàng"
            >
              ×
            </button>
          </div>

          <p className="page-desc" style={{ marginTop: 0, maxWidth: 'none' }}>
            Nhập mã đơn hàng (ví dụ <code>ZW-261125-XXXX</code>) để xem trạng thái
            thực tế từ hệ thống. Tranh đã lưu: <strong>{savedPrintIds.length}</strong>.
          </p>

          <form
            className="order-lookup-bar"
            onSubmit={(e) => {
              e.preventDefault();
              runOrderLookup(orderLookupCode);
            }}
          >
            <input
              type="text"
              className="checkout-input"
              placeholder="Nhập mã đơn hàng ZW-..."
              value={orderLookupCode}
              onChange={(e) => setOrderLookupCode(e.target.value)}
              aria-label="Mã đơn hàng cần tra cứu"
              data-testid="order-lookup-input"
            />
            <button
              type="submit"
              className="footer-submit-btn"
              disabled={lookupLoading}
              data-testid="order-lookup-submit"
            >
              {lookupLoading ? 'ĐANG TÌM…' : 'TRA CỨU'}
            </button>
          </form>

          {recentOrderCodes.length > 0 && (
            <div className="recent-orders-wrap">
              <div className="checkout-label-mono">ĐƠN HÀNG GẦN ĐÂY</div>
              <div className="chip-row" style={{ marginTop: 6 }}>
                {recentOrderCodes.map((code) => (
                  <button
                    key={code}
                    type="button"
                    className={`chip-btn ${
                      lookedUpOrder?.orderCode === code ? 'is-selected' : ''
                    }`}
                    onClick={() => {
                      setOrderLookupCode(code);
                      runOrderLookup(code);
                    }}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
          )}

          {lookupError && (
            <p className="footer-error" role="alert" style={{ marginTop: 10 }}>
              {lookupError}
            </p>
          )}

          {lookedUpOrder && (
            <div className="order-detail-card" data-testid="order-lookup-result">
              <div className="order-detail-header">
                <div>
                  <div className="checkout-label-mono">MÃ ĐƠN</div>
                  <div className="checkout-order-code" style={{ fontSize: 18 }}>
                    {lookedUpOrder.orderCode}
                  </div>
                </div>
                <div className="order-status-row" style={{ margin: 0 }}>
                  <span className="order-status-badge">
                    {ORDER_STATUS_LABELS[lookedUpOrder.orderStatus]}
                  </span>
                  <span
                    className={`order-status-badge ${
                      lookedUpOrder.paymentStatus === 'PAID'
                        ? 'is-paid'
                        : 'is-pending'
                    }`}
                  >
                    {PAYMENT_STATUS_LABELS[lookedUpOrder.paymentStatus]}
                  </span>
                </div>
              </div>

              <div className="checkout-meta-text" style={{ marginTop: 10 }}>
                <strong>{lookedUpOrder.customerName}</strong> ·{' '}
                {lookedUpOrder.customerPhone} · {lookedUpOrder.customerEmail}
                <br />
                {lookedUpOrder.shippingAddress}
                <br />
                Thanh toán: {PAYMENT_METHOD_LABELS[lookedUpOrder.paymentMethod]}
              </div>

              <div className="checkout-items-list" style={{ marginTop: 12 }}>
                {lookedUpOrder.items.map((item) => {
                  const frameLabel =
                    FRAME_OPTIONS.find((f) => f.id === item.frame)?.label ??
                    item.frame;
                  return (
                    <div key={item.id} className="checkout-summary-item">
                      <PrintCrop
                        printId={item.printId}
                        style={{ width: 38, aspectRatio: '3 / 4', flexShrink: 0 }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="drawer-item-title">{item.title}</div>
                        <div className="drawer-item-artist">
                          {item.size} · {frameLabel} · SL: {item.quantity}
                        </div>
                      </div>
                      <div className="drawer-subtotal-val" style={{ fontSize: 12 }}>
                        {formatMoney(
                          item.lineTotalUsd,
                          lookedUpOrder.currency,
                          true,
                          currencies,
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="checkout-totals" style={{ marginTop: 10 }}>
                <div className="checkout-total-row is-grand">
                  <span>Tổng cộng</span>
                  <span className="drawer-subtotal-val">
                    {formatMoney(
                      lookedUpOrder.totalUsd,
                      lookedUpOrder.currency,
                      true,
                      currencies,
                    )}
                  </span>
                </div>
              </div>

              {lookedUpOrder.paymentMethod === 'VIETQR' &&
                lookedUpOrder.paymentStatus === 'PENDING' && (
                  <div className="order-qr-box" style={{ marginTop: 12 }}>
                    <img
                      src={buildVietQrUrl(
                        lookedUpOrder.orderCode,
                        lookedUpOrder.totalUsd,
                      )}
                      alt={`VietQR ${lookedUpOrder.orderCode}`}
                      className="order-qr-img"
                    />
                    <div className="order-qr-info">
                      <div className="checkout-label-mono">
                        CHỜ CHUYỂN KHOẢN VIETQR
                      </div>
                      <p className="checkout-meta-text">
                        {formatEstimatedVnd(lookedUpOrder.totalUsd)} · Nội dung:{' '}
                        <strong>ZESTWELL {lookedUpOrder.orderCode}</strong>
                      </p>
                      <button
                        type="button"
                        className="drawer-checkout-btn"
                        disabled={confirmingPay}
                        onClick={() =>
                          handleConfirmOrderPayment(lookedUpOrder.orderCode)
                        }
                      >
                        {confirmingPay
                          ? 'ĐANG XÁC NHẬN…'
                          : 'XÁC NHẬN THANH TOÁN (SANDBOX)'}
                      </button>
                    </div>
                  </div>
                )}
            </div>
          )}
        </div>
      </div>
    );
  }

  const contentMap: Record<
    Exclude<NavSectionModal, null | 'saved' | 'account'>,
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
                  {formatMoney(p.price, currency, false, currencies)}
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
