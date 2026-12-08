import React, { useEffect, useState } from 'react';
import { UserProfile } from '../../api/authApi';
import {
  orderApi,
  OrderCalculationResult,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../../api/orderApi';
import { CurrencyRateMap } from '../../context/ShopContext';
import {
  CURRENCIES,
  CurrencyCode,
  FRAME_OPTIONS,
  PRINTS,
  PrintItem,
} from '../../data/prints';
import { BagLineItem, formatMoney, getBagSummary } from '../../utils/galleryMath';
import { PrintCrop } from '../print/PrintCrop';

const USD_TO_VND_ESTIMATE = 25000;

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  PRINTING: 'Đang in lưu trữ',
  SHIPPED: 'Đang giao hàng',
  DELIVERED: 'Đã giao hàng',
  CANCELLED: 'Đã hủy',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: 'Chờ thanh toán',
  PAID: 'Đã thanh toán',
  FAILED: 'Thanh toán thất bại',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  COD: 'Thanh toán khi nhận hàng (COD)',
  VIETQR: 'Chuyển khoản ngân hàng (VietQR)',
};

export const VIETQR_PAYMENT_IMAGE_URL = '/src/assets/vietqr-payment.jpg?v=vpbank2';

export function buildVietQrUrl(_orderCode?: string, _totalUsd?: number): string {
  return VIETQR_PAYMENT_IMAGE_URL;
}

export function formatEstimatedVnd(totalUsd: number): string {
  const amountVnd = Math.round(totalUsd * USD_TO_VND_ESTIMATE);
  return `${amountVnd.toLocaleString('vi-VN')} ₫`;
}

interface CheckoutModalProps {
  isOpen: boolean;
  user?: UserProfile | null;
  prints?: readonly PrintItem[];
  currencies?: CurrencyRateMap;
  items: BagLineItem[];
  currency: CurrencyCode;
  orderSummary?: OrderCalculationResult | null;
  onClose: () => void;
  onOrderCreated: (order: OrderRecord) => void;
  onOpenOrderLookup: () => void;
}

export function CheckoutModal({
  isOpen,
  user = null,
  prints = PRINTS,
  currencies = CURRENCIES,
  items,
  currency,
  orderSummary,
  onClose,
  onOrderCreated,
  onOpenOrderLookup,
}: CheckoutModalProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('VIETQR');
  const [submitting, setSubmitting] = useState(false);
  const [confirmingPay, setConfirmingPay] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<OrderRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedMemo, setCopiedMemo] = useState(false);
  const [transferReported, setTransferReported] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setCopiedCode(false);
      setTransferReported(false);
      if (user) {
        setCustomerName((prev) => prev || user.fullName || '');
        setCustomerEmail((prev) => prev || user.email || '');
        setCustomerPhone((prev) => prev || user.phone || '');
        setShippingAddress((prev) => prev || user.address || '');
      }
    } else {
      setCreatedOrder(null);
    }
  }, [isOpen, user]);

  if (!isOpen) return null;

  const { subtotal } = getBagSummary(items);
  const displaySubtotal = orderSummary ? orderSummary.subtotal : subtotal;
  const displayShipping = orderSummary
    ? orderSummary.shipping
    : displaySubtotal >= 80
      ? 0
      : 2;
  const displayTax = orderSummary
    ? orderSummary.tax
    : Math.round(displaySubtotal * 0.08 * 100) / 100;
  const displayTotal = orderSummary
    ? orderSummary.total
    : Math.round((displaySubtotal + displayShipping + displayTax) * 100) / 100;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (items.length === 0) return;

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const order = await orderApi.create({
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        note: note.trim() || undefined,
        currency,
        paymentMethod,
        items: items.map((item) => ({
          printId: item.printId,
          paper: item.paper,
          size: item.size,
          signature: item.signature,
          frame: item.frame,
          quantity: item.quantity,
        })),
      });
      setCreatedOrder(order);
      onOrderCreated(order);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể tạo đơn hàng lúc này. Vui lòng thử lại.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmSandboxPayment = async () => {
    if (!createdOrder) return;
    setErrorMsg(null);
    setConfirmingPay(true);
    try {
      const updated = await orderApi.confirmPayment(createdOrder.orderCode);
      setCreatedOrder(updated);
      setTransferReported(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể gửi thông báo chuyển khoản. Vui lòng thử lại.',
      );
    } finally {
      setConfirmingPay(false);
    }
  };

  const handleCopyCode = async () => {
    if (!createdOrder) return;
    try {
      await navigator.clipboard.writeText(createdOrder.orderCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const handleCopyMemo = async () => {
    if (!createdOrder) return;
    try {
      await navigator.clipboard.writeText(`LARTIQUE ${createdOrder.orderCode}`);
      setCopiedMemo(true);
      window.setTimeout(() => setCopiedMemo(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  return (
    <div
      className="modal-scrim checkout-scrim"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={createdOrder ? 'Xác nhận đơn hàng' : 'Thanh toán đơn hàng'}
    >
      <div
        className="modal-card checkout-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2 className="modal-heading">
            {!createdOrder
              ? 'THANH TOÁN ĐƠN HÀNG'
              : createdOrder.paymentMethod === 'VIETQR' &&
                  createdOrder.paymentStatus === 'PENDING'
                ? 'CHỜ THANH TOÁN CHUYỂN KHOẢN'
                : 'ĐẶT HÀNG THÀNH CÔNG'}
          </h2>
          <button
            type="button"
            className="drawer-close"
            onClick={onClose}
            aria-label="Đóng thanh toán"
          >
            ×
          </button>
        </div>

        {createdOrder ? (
          <div className="checkout-success" data-testid="checkout-confirmation">
            <div className="checkout-code-banner">
              <div>
                <div className="checkout-label-mono">MÃ ĐƠN HÀNG CỦA BẠN</div>
                <div
                  className="checkout-order-code"
                  data-testid="confirmed-order-code"
                >
                  {createdOrder.orderCode}
                </div>
              </div>
              <button
                type="button"
                className="chip-btn"
                onClick={handleCopyCode}
              >
                {copiedCode ? 'ĐÃ SAO CHÉP' : 'SAO CHÉP MÃ'}
              </button>
            </div>

            <div className="order-status-row">
              <span className="order-status-badge">
                Đơn hàng: {ORDER_STATUS_LABELS[createdOrder.orderStatus]}
              </span>
              <span
                className={`order-status-badge ${
                  createdOrder.paymentStatus === 'PAID'
                    ? 'is-paid'
                    : 'is-pending'
                }`}
                data-testid="confirmed-payment-status"
              >
                Thanh toán: {PAYMENT_STATUS_LABELS[createdOrder.paymentStatus]}
              </span>
            </div>

            <div className="checkout-meta-grid">
              <div>
                <div className="checkout-label-mono">NGƯỜI NHẬN</div>
                <p className="checkout-meta-text">
                  <strong>{createdOrder.customerName}</strong>
                  <br />
                  {createdOrder.customerEmail} · {createdOrder.customerPhone}
                  <br />
                  {createdOrder.shippingAddress}
                </p>
              </div>
              <div>
                <div className="checkout-label-mono">PHƯƠNG THỨC & TỔNG TIỀN</div>
                <p className="checkout-meta-text">
                  {PAYMENT_METHOD_LABELS[createdOrder.paymentMethod]}
                  <br />
                  <strong>
                    {formatMoney(
                      createdOrder.totalUsd,
                      createdOrder.currency,
                      true,
                      currencies,
                    )}
                  </strong>
                  {createdOrder.paymentMethod === 'VIETQR' &&
                    createdOrder.currency !== 'VND' && (
                      <span>
                        {' '}
                        (≈ {formatEstimatedVnd(createdOrder.totalUsd)})
                      </span>
                    )}
                </p>
              </div>
            </div>

            {createdOrder.paymentMethod === 'VIETQR' &&
              createdOrder.paymentStatus === 'PENDING' && (
                <div className="order-qr-box">
                  <img
                    src={buildVietQrUrl(
                      createdOrder.orderCode,
                      createdOrder.totalUsd,
                    )}
                    alt={`Mã VietQR chuyển khoản đơn hàng ${createdOrder.orderCode}`}
                    className="order-qr-img"
                  />
                  <div className="order-qr-info">
                    <div className="checkout-label-mono">
                      QUÉT MÃ VIETQR CHUYỂN KHOẢN
                    </div>
                    <dl className="qr-transfer-details">
                      <div className="qr-transfer-row">
                        <dt>Ngân hàng</dt>
                        <dd>VPBank</dd>
                      </div>
                      <div className="qr-transfer-row">
                        <dt>Người nhận</dt>
                        <dd>Võ Thị Thanh Tuyền</dd>
                      </div>
                      <div className="qr-transfer-row">
                        <dt>Số tài khoản</dt>
                        <dd className="qr-mono-val">250117997</dd>
                      </div>
                      <div className="qr-transfer-row">
                        <dt>Số tiền</dt>
                        <dd className="qr-amount-val">
                          {formatEstimatedVnd(createdOrder.totalUsd)}
                        </dd>
                      </div>
                      <div className="qr-transfer-row is-memo">
                        <dt>Nội dung CK</dt>
                        <dd>
                          <span className="qr-memo-pill">
                            LARTIQUE {createdOrder.orderCode}
                          </span>
                          <button
                            type="button"
                            className="qr-copy-btn"
                            onClick={handleCopyMemo}
                          >
                            {copiedMemo ? 'Đã chép' : 'Chép'}
                          </button>
                        </dd>
                      </div>
                    </dl>
                    {transferReported ||
                    (createdOrder.note ?? '').includes('chờ đối soát') ? (
                      <div
                        className="qr-reconcile-notice"
                        role="status"
                        data-testid="qr-reconcile-notice"
                      >
                        Đã ghi nhận thông báo chuyển khoản. Đơn hàng vẫn ở trạng
                        thái <strong>Chờ thanh toán</strong> và sẽ chuyển sang{' '}
                        <strong>Đã thanh toán</strong> sau khi L&apos;ARTIQUE đối
                        soát giao dịch ngân hàng thành công.
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="drawer-checkout-btn"
                        onClick={handleConfirmSandboxPayment}
                        disabled={confirmingPay}
                        data-testid="confirm-sandbox-payment-btn"
                      >
                        {confirmingPay
                          ? 'ĐANG GỬI THÔNG BÁO…'
                          : 'TÔI ĐÃ CHUYỂN KHOẢN — GỬI YÊU CẦU ĐỐI SOÁT'}
                      </button>
                    )}
                  </div>
                </div>
              )}

            {errorMsg && (
              <p className="footer-error" role="alert">
                {errorMsg}
              </p>
            )}

            <div className="checkout-success-actions">
              <button
                type="button"
                className="chip-btn"
                onClick={() => {
                  onClose();
                  onOpenOrderLookup();
                }}
              >
                TRA CỨU ĐƠN HÀNG
              </button>
              <button
                type="button"
                className="drawer-checkout-btn"
                style={{ flex: 1 }}
                onClick={onClose}
              >
                TIẾP TỤC XEM TRIỂN LÃM →
              </button>
            </div>
          </div>
        ) : (
          <form className="checkout-grid" onSubmit={handleSubmit} noValidate>
            <div className="checkout-form-col">
              <div className="checkout-section-title">1. Thông tin giao hàng</div>

              <div className="checkout-field">
                <label htmlFor="checkout-name" className="checkout-label-mono">
                  Họ và tên *
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  className="checkout-input"
                  placeholder="Nguyễn Minh Anh"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  required
                />
              </div>

              <div className="checkout-row-2">
                <div className="checkout-field">
                  <label htmlFor="checkout-email" className="checkout-label-mono">
                    Email *
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    className="checkout-input"
                    placeholder="ban@lartique.vn"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="checkout-field">
                  <label htmlFor="checkout-phone" className="checkout-label-mono">
                    Số điện thoại *
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    className="checkout-input"
                    placeholder="0909 123 456"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="checkout-field">
                <label htmlFor="checkout-address" className="checkout-label-mono">
                  Địa chỉ nhận hàng *
                </label>
                <input
                  id="checkout-address"
                  type="text"
                  className="checkout-input"
                  placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP"
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  required
                />
              </div>

              <div className="checkout-field">
                <label htmlFor="checkout-note" className="checkout-label-mono">
                  Ghi chú đơn hàng (tùy chọn)
                </label>
                <input
                  id="checkout-note"
                  type="text"
                  className="checkout-input"
                  placeholder="Giao giờ hành chính, gói quà tặng…"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <div className="checkout-section-title" style={{ marginTop: 18 }}>
                2. Phương thức thanh toán
              </div>

              <div
                className="payment-options"
                role="radiogroup"
                aria-label="Phương thức thanh toán"
              >
                {(
                  [
                    {
                      id: 'VIETQR' as const,
                      title: 'Chuyển khoản ngân hàng (VietQR)',
                      desc: 'Quét mã VietQR VPBank nhanh chóng kèm nội dung chuyển khoản theo mã đơn hàng.',
                    },
                    {
                      id: 'COD' as const,
                      title: 'Thanh toán khi nhận hàng (COD)',
                      desc: 'Thanh toán trực tiếp cho đơn vị vận chuyển khi kiểm tra tranh.',
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === opt.id}
                    className={`payment-option-card ${
                      paymentMethod === opt.id ? 'is-selected' : ''
                    }`}
                    onClick={() => setPaymentMethod(opt.id)}
                  >
                    <span className="payment-option-title">{opt.title}</span>
                    <span className="payment-option-desc">{opt.desc}</span>
                  </button>
                ))}
              </div>

              {errorMsg && (
                <p className="footer-error" role="alert" data-testid="checkout-error">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                className="drawer-checkout-btn"
                style={{ marginTop: 16 }}
                disabled={submitting || items.length === 0}
                data-testid="submit-order-btn"
              >
                {submitting
                  ? 'ĐANG LƯU ĐƠN HÀNG…'
                  : `HOÀN TẤT ĐẶT HÀNG · ${formatMoney(displayTotal, currency, true, currencies)}`}
              </button>
            </div>

            <div className="checkout-summary-col">
              <div className="checkout-section-title">
                Tóm tắt đơn hàng ({items.reduce((s, i) => s + i.quantity, 0)})
              </div>

              <div className="checkout-items-list">
                {items.map((item) => {
                  const print =
                    prints.find((p) => p.id === item.printId) ??
                    PRINTS[item.printId] ??
                    PRINTS[0];
                  const frameOpt =
                    FRAME_OPTIONS.find((f) => f.id === item.frame) ??
                    FRAME_OPTIONS[0];
                  const lineUsd =
                    (print.price + frameOpt.extraPrice) * item.quantity;

                  return (
                    <div key={item.key} className="checkout-summary-item">
                      <PrintCrop
                        printId={item.printId}
                        style={{ width: 44, aspectRatio: '3 / 4', flexShrink: 0 }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="drawer-item-title">{print.title}</div>
                        <div className="drawer-item-artist">
                          {item.size} · {frameOpt.label}
                        </div>
                        <div className="drawer-item-size">
                          SL: {item.quantity} · {item.paper}
                        </div>
                      </div>
                      <div className="drawer-subtotal-val" style={{ fontSize: 12 }}>
                        {formatMoney(lineUsd, currency, true, currencies)}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="checkout-totals">
                <div className="checkout-total-row">
                  <span>Tạm tính</span>
                  <span className="drawer-subtotal-val">
                    {formatMoney(displaySubtotal, currency, true, currencies)}
                  </span>
                </div>
                <div className="checkout-total-row">
                  <span>Vận chuyển</span>
                  <span className="drawer-subtotal-val">
                    {displayShipping === 0
                      ? 'Miễn phí'
                      : formatMoney(displayShipping, currency, true, currencies)}
                  </span>
                </div>
                <div className="checkout-total-row">
                  <span>Thuế (8%)</span>
                  <span className="drawer-subtotal-val">
                    {formatMoney(displayTax, currency, true, currencies)}
                  </span>
                </div>
                <div className="checkout-total-row is-grand">
                  <span>Tổng cộng</span>
                  <span className="drawer-subtotal-val">
                    {formatMoney(displayTotal, currency, true, currencies)}
                  </span>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
