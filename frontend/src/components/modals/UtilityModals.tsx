import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, EyeOff } from 'lucide-react';
import { orderApi, OrderRecord } from '../../api/orderApi';
import { useAuth } from '../../context/AuthContext';
import { CurrencyRateMap } from '../../context/ShopContext';
import {
  CURRENCIES,
  CurrencyCode,
  FRAME_OPTIONS,
  getCategoryLabel,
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
import { ImageSlider } from '../common/ImageSlider';
import { NavSectionModal } from '../layout/NavBar';
import { PrintCrop } from '../print/PrintCrop';

type GuestTab = 'login' | 'register' | 'lookup';
type MemberTab = 'orders' | 'profile' | 'lookup';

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
  const { user, isAuthenticated, login, register, updateProfile, logout } =
    useAuth();

  const [showPassword, setShowPassword] = useState(false);

  // Account modal tabs
  const [guestTab, setGuestTab] = useState<GuestTab>('login');
  const [memberTab, setMemberTab] = useState<MemberTab>('orders');

  const sliderSlides = useMemo(() => {
    const withImages = prints.filter((p) => Boolean(p.imageUrl));
    const source = withImages.length > 0 ? withImages : PRINTS.filter((p) => Boolean(p.imageUrl));
    return {
      images: source.map((p) => p.imageUrl as string),
      captions: source.map((p) => ({
        title: p.title,
        artist: `${p.artist} · ${p.year}`,
        category: getCategoryLabel(p.category),
      })),
    };
  }, [prints]);

  // Auth form states
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Profile edit states
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  // Authenticated order history
  const [myOrders, setMyOrders] = useState<OrderRecord[]>([]);
  const [myOrdersLoading, setMyOrdersLoading] = useState(false);
  const [myOrdersError, setMyOrdersError] = useState<string | null>(null);

  // Order lookup state
  const [orderLookupCode, setOrderLookupCode] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookedUpOrder, setLookedUpOrder] = useState<OrderRecord | null>(null);
  const [confirmingOrderCode, setConfirmingOrderCode] = useState<string | null>(
    null,
  );
  const [copiedTransferCode, setCopiedTransferCode] = useState<string | null>(
    null,
  );

  const handleCopyTransferMemo = async (orderCode: string) => {
    try {
      await navigator.clipboard.writeText(`LARTIQUE ${orderCode}`);
      setCopiedTransferCode(orderCode);
      window.setTimeout(() => {
        setCopiedTransferCode((prev) => (prev === orderCode ? null : prev));
      }, 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const loadMyOrders = useCallback(async () => {
    setMyOrdersError(null);
    setMyOrdersLoading(true);
    try {
      const list = await orderApi.getMyOrders();
      setMyOrders(list);
    } catch (err) {
      setMyOrdersError(
        err instanceof Error
          ? err.message
          : 'Không thể tải lịch sử đơn hàng lúc này.',
      );
    } finally {
      setMyOrdersLoading(false);
    }
  }, []);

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
    if (sectionModal !== 'account') return;
    setAuthError(null);
    setProfileNotice(null);
    setLookupError(null);
    setShowPassword(false);

    if (user) {
      setProfileName(user.fullName);
      setProfilePhone(user.phone ?? '');
      setProfileAddress(user.address ?? '');
      loadMyOrders();
    } else if (recentOrderCodes.length > 0 && !orderLookupCode) {
      setOrderLookupCode(recentOrderCodes[0]);
    }
  }, [sectionModal, user, loadMyOrders, recentOrderCodes, orderLookupCode]);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      await login({ email: authEmail, password: authPassword });
      setAuthPassword('');
      setMemberTab('orders');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Đăng nhập không thành công.',
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      await register({
        fullName: authName,
        email: authEmail,
        password: authPassword,
        phone: authPhone || undefined,
      });
      setAuthPassword('');
      setMemberTab('orders');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Đăng ký không thành công.',
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setProfileNotice(null);
    setAuthError(null);
    setProfileSaving(true);
    try {
      await updateProfile({
        fullName: profileName,
        phone: profilePhone,
        address: profileAddress,
      });
      setProfileNotice('Đã lưu thay đổi hồ sơ vào tài khoản.');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Không thể cập nhật hồ sơ.',
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handleConfirmOrderPayment = async (orderCode: string) => {
    setLookupError(null);
    setMyOrdersError(null);
    setConfirmingOrderCode(orderCode);
    try {
      const updated = await orderApi.confirmPayment(orderCode);
      setLookedUpOrder((prev) =>
        prev?.orderCode === orderCode ? updated : prev,
      );
      setMyOrders((prev) =>
        prev.map((o) => (o.orderCode === orderCode ? updated : o)),
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể xác nhận thanh toán lúc này.';
      setLookupError(msg);
      setMyOrdersError(msg);
    } finally {
      setConfirmingOrderCode(null);
    }
  };

  // Search is handled inline by ExpandingSearchDock in NavBar
  void searchOpen;
  void onCloseSearch;
  if (!sectionModal) return null;

  const renderOrderCard = (order: OrderRecord, keyPrefix: string) => (
    <div
      key={`${keyPrefix}-${order.orderCode}`}
      className="order-detail-card"
      data-testid={`${keyPrefix}-order-card`}
    >
      <div className="order-detail-header">
        <div>
          <div className="checkout-label-mono">MÃ ĐƠN HÀNG</div>
          <div className="checkout-order-code" style={{ fontSize: 18 }}>
            {order.orderCode}
          </div>
        </div>
        <div className="order-status-row" style={{ margin: 0 }}>
          <span className="order-status-badge">
            {ORDER_STATUS_LABELS[order.orderStatus]}
          </span>
          <span
            className={`order-status-badge ${
              order.paymentStatus === 'PAID' ? 'is-paid' : 'is-pending'
            }`}
          >
            {PAYMENT_STATUS_LABELS[order.paymentStatus]}
          </span>
        </div>
      </div>

      <div className="order-info-section">
        <div className="order-section-caption">Thông tin giao nhận</div>
        <dl className="order-info-list">
          <div className="order-info-row">
            <dt>Người nhận</dt>
            <dd>
              <strong>{order.customerName}</strong>
            </dd>
          </div>
          <div className="order-info-row">
            <dt>Điện thoại</dt>
            <dd>{order.customerPhone}</dd>
          </div>
          <div className="order-info-row">
            <dt>Email</dt>
            <dd>{order.customerEmail}</dd>
          </div>
          <div className="order-info-row">
            <dt>Địa chỉ</dt>
            <dd>{order.shippingAddress}</dd>
          </div>
          <div className="order-info-row">
            <dt>Thanh toán</dt>
            <dd>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</dd>
          </div>
          {order.note && (
            <div className="order-info-row">
              <dt>Ghi chú</dt>
              <dd>{order.note}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="order-info-section">
        <div className="order-section-caption">
          Tác phẩm đã đặt ({order.items.reduce((s, i) => s + i.quantity, 0)})
        </div>
        <div className="checkout-items-list" style={{ marginTop: 6 }}>
          {order.items.map((item) => {
            const frameLabel =
              FRAME_OPTIONS.find((f) => f.id === item.frame)?.label ??
              item.frame;
            return (
              <div key={item.id} className="checkout-summary-item">
                <PrintCrop
                  printId={item.printId}
                  style={{
                    width: 42,
                    aspectRatio: '3 / 4',
                    flexShrink: 0,
                    borderRadius: 4,
                  }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="drawer-item-title">{item.title}</div>
                  <div className="order-item-spec">
                    {item.size} · {frameLabel} · SL: {item.quantity}
                  </div>
                </div>
                <div className="drawer-subtotal-val" style={{ fontSize: 13 }}>
                  {formatMoney(
                    item.lineTotalUsd,
                    order.currency,
                    true,
                    currencies,
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="checkout-totals" style={{ marginTop: 10 }}>
        <div className="checkout-total-row">
          <span>Tạm tính</span>
          <span className="drawer-subtotal-val">
            {formatMoney(order.subtotalUsd, order.currency, true, currencies)}
          </span>
        </div>
        <div className="checkout-total-row">
          <span>Phí vận chuyển</span>
          <span className="drawer-subtotal-val">
            {order.shippingUsd === 0
              ? 'Miễn phí'
              : formatMoney(order.shippingUsd, order.currency, true, currencies)}
          </span>
        </div>
        <div className="checkout-total-row">
          <span>Thuế VAT (8%)</span>
          <span className="drawer-subtotal-val">
            {formatMoney(order.taxUsd, order.currency, true, currencies)}
          </span>
        </div>
        <div className="checkout-total-row is-grand">
          <span>Tổng cộng</span>
          <span className="drawer-subtotal-val">
            {formatMoney(order.totalUsd, order.currency, true, currencies)}
          </span>
        </div>
      </div>

      {order.paymentMethod === 'VIETQR' &&
        order.paymentStatus === 'PENDING' && (
          <div className="order-qr-box" style={{ marginTop: 14 }}>
            <img
              src={buildVietQrUrl(order.orderCode, order.totalUsd)}
              alt={`VietQR ${order.orderCode}`}
              className="order-qr-img"
            />
            <div className="order-qr-info">
              <div className="checkout-label-mono">
                THÔNG TIN CHUYỂN KHOẢN VIETQR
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
                    {formatEstimatedVnd(order.totalUsd)}
                  </dd>
                </div>
                <div className="qr-transfer-row is-memo">
                  <dt>Nội dung CK</dt>
                  <dd>
                    <span className="qr-memo-pill">
                      LARTIQUE {order.orderCode}
                    </span>
                    <button
                      type="button"
                      className="qr-copy-btn"
                      onClick={() => handleCopyTransferMemo(order.orderCode)}
                    >
                      {copiedTransferCode === order.orderCode
                        ? 'Đã chép'
                        : 'Chép'}
                    </button>
                  </dd>
                </div>
              </dl>
              {(order.note ?? '').includes('chờ đối soát') ? (
                <div className="qr-reconcile-notice" role="status">
                  Đã ghi nhận thông báo chuyển khoản — đang chờ L&apos;ARTIQUE đối
                  soát ngân hàng (trạng thái hiện tại vẫn là{' '}
                  <strong>Chờ thanh toán</strong>).
                </div>
              ) : (
                <button
                  type="button"
                  className="drawer-checkout-btn"
                  disabled={confirmingOrderCode === order.orderCode}
                  onClick={() => handleConfirmOrderPayment(order.orderCode)}
                >
                  {confirmingOrderCode === order.orderCode
                    ? 'ĐANG GỬI THÔNG BÁO…'
                    : 'TÔI ĐÃ CHUYỂN KHOẢN — GỬI YÊU CẦU ĐỐI SOÁT'}
                </button>
              )}
            </div>
          </div>
        )}
    </div>
  );

  const renderOrderLookupPanel = () => (
    <div>
      <p className="page-desc" style={{ marginTop: 0, maxWidth: 'none' }}>
        Nhập mã đơn hàng (ví dụ <code>ZW-261124-XXXX</code>) để xem trạng thái
        thực tế từ hệ thống.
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

      {lookedUpOrder && renderOrderCard(lookedUpOrder, 'lookup')}
    </div>
  );

  if (sectionModal === 'account') {
    if (!isAuthenticated || !user) {
      return (
        <div
          className="modal-scrim auth-modal-scrim"
          onClick={onCloseSection}
          role="dialog"
          aria-modal="true"
          aria-label="Đăng nhập, Đăng ký & Tra cứu đơn hàng"
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            className="auth-split-modal"
            onClick={(e) => e.stopPropagation()}
            data-testid="auth-split-modal"
          >
            <div className="auth-slider-pane" data-testid="auth-image-slider">
              <div className="auth-slider-brand">
                <span className="auth-slider-logo">L&apos;ARTIQUE</span>
                <span className="auth-slider-tag">Mùa Nắng Hạ · 17 Tác Phẩm</span>
              </div>
              <ImageSlider
                images={sliderSlides.images}
                captions={sliderSlides.captions}
                interval={4500}
                className="h-full w-full"
              />
            </div>

            <div className="auth-form-pane">
              <div className="modal-head" style={{ marginBottom: 12 }}>
                <div>
                  <div className="auth-kicker">NHÀ SƯU TẦM L&apos;ARTIQUE</div>
                  <h2 className="modal-heading">
                    {guestTab === 'login'
                      ? 'Chào mừng trở lại'
                      : guestTab === 'register'
                        ? 'Tạo tài khoản mới'
                        : 'Tra cứu đơn hàng'}
                  </h2>
                </div>
                <button
                  type="button"
                  className="drawer-close"
                  onClick={onCloseSection}
                  aria-label="Đóng tài khoản"
                >
                  ×
                </button>
              </div>

              <div className="auth-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={guestTab === 'login'}
                  className={`auth-tab-btn ${guestTab === 'login' ? 'is-active' : ''}`}
                  onClick={() => {
                    setGuestTab('login');
                    setAuthError(null);
                  }}
                  data-testid="auth-tab-login"
                >
                  Đăng nhập
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={guestTab === 'register'}
                  className={`auth-tab-btn ${guestTab === 'register' ? 'is-active' : ''}`}
                  onClick={() => {
                    setGuestTab('register');
                    setAuthError(null);
                  }}
                  data-testid="auth-tab-register"
                >
                  Đăng ký
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={guestTab === 'lookup'}
                  className={`auth-tab-btn ${guestTab === 'lookup' ? 'is-active' : ''}`}
                  onClick={() => {
                    setGuestTab('lookup');
                    setAuthError(null);
                  }}
                  data-testid="auth-tab-lookup"
                >
                  Tra cứu đơn
                </button>
              </div>

              <AnimatePresence mode="wait">
                {guestTab === 'login' && (
                  <motion.form
                    key="login-form"
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleLogin}
                    noValidate
                    className="auth-form-body"
                  >
                    <p className="auth-subtitle">
                      Đăng nhập để đồng bộ tranh đã lưu, theo dõi đơn hàng và điền nhanh thông tin giao nhận.
                    </p>
                    <div className="checkout-field">
                      <label htmlFor="login-email" className="checkout-label-mono">
                        Email
                      </label>
                      <input
                        id="login-email"
                        type="email"
                        className="checkout-input auth-input"
                        placeholder="ban@lartique.vn"
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="checkout-field">
                      <label
                        htmlFor="login-password"
                        className="checkout-label-mono"
                      >
                        Mật khẩu
                      </label>
                      <div className="auth-password-wrap">
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          className="checkout-input auth-input auth-input-password"
                          placeholder="Nhập mật khẩu của bạn"
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                          required
                        />
                        <button
                          type="button"
                          className="auth-eye-btn"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    {authError && (
                      <p className="footer-error" role="alert">
                        {authError}
                      </p>
                    )}
                    <button
                      type="submit"
                      className="drawer-checkout-btn auth-submit-btn"
                      disabled={authSubmitting}
                      data-testid="auth-login-submit"
                    >
                      {authSubmitting ? 'ĐANG ĐĂNG NHẬP…' : 'ĐĂNG NHẬP →'}
                    </button>

                    <div className="auth-switch-hint">
                      Chưa có tài khoản sưu tầm?{' '}
                      <button
                        type="button"
                        className="auth-switch-link"
                        onClick={() => {
                          setGuestTab('register');
                          setAuthError(null);
                        }}
                      >
                        Đăng ký ngay
                      </button>
                    </div>
                  </motion.form>
                )}

                {guestTab === 'register' && (
                  <motion.form
                    key="register-form"
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleRegister}
                    noValidate
                    className="auth-form-body"
                  >
                    <p className="auth-subtitle">
                      Trở thành thành viên L&apos;ARTIQUE để lưu giữ tác phẩm yêu thích và nhận ưu đãi ấn bản mới.
                    </p>
                    <div className="checkout-field">
                      <label htmlFor="reg-name" className="checkout-label-mono">
                        Họ và tên *
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        className="checkout-input auth-input"
                        placeholder="Nguyễn Minh Anh"
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="checkout-field">
                      <label htmlFor="reg-email" className="checkout-label-mono">
                        Email *
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        className="checkout-input auth-input"
                        placeholder="ban@lartique.vn"
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="checkout-row-2">
                      <div className="checkout-field">
                        <label htmlFor="reg-phone" className="checkout-label-mono">
                          Số điện thoại
                        </label>
                        <input
                          id="reg-phone"
                          type="tel"
                          className="checkout-input auth-input"
                          placeholder="0909 123 456"
                          value={authPhone}
                          onChange={(e) => setAuthPhone(e.target.value)}
                        />
                      </div>
                      <div className="checkout-field">
                        <label
                          htmlFor="reg-password"
                          className="checkout-label-mono"
                        >
                          Mật khẩu (≥ 6 ký tự) *
                        </label>
                        <div className="auth-password-wrap">
                          <input
                            id="reg-password"
                            type={showPassword ? 'text' : 'password'}
                            className="checkout-input auth-input auth-input-password"
                            placeholder="••••••••"
                            value={authPassword}
                            onChange={(e) => setAuthPassword(e.target.value)}
                            required
                          />
                          <button
                            type="button"
                            className="auth-eye-btn"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                    {authError && (
                      <p className="footer-error" role="alert">
                        {authError}
                      </p>
                    )}
                    <button
                      type="submit"
                      className="drawer-checkout-btn auth-submit-btn"
                      disabled={authSubmitting}
                      data-testid="auth-register-submit"
                    >
                      {authSubmitting ? 'ĐANG TẠO TÀI KHOẢN…' : 'TẠO TÀI KHOẢN →'}
                    </button>

                    <div className="auth-switch-hint">
                      Đã có tài khoản?{' '}
                      <button
                        type="button"
                        className="auth-switch-link"
                        onClick={() => {
                          setGuestTab('login');
                          setAuthError(null);
                        }}
                      >
                        Đăng nhập
                      </button>
                    </div>
                  </motion.form>
                )}

                {guestTab === 'lookup' && (
                  <motion.div
                    key="lookup-form"
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.2 }}
                  >
                    {renderOrderLookupPanel()}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      );
    }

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
            <h2 className="modal-heading">Hồ sơ nhà sưu tầm</h2>
            <button
              type="button"
              className="drawer-close"
              onClick={onCloseSection}
              aria-label="Đóng tài khoản"
            >
              ×
            </button>
          </div>

          <div className="account-header-bar">
            <div>
              <div className="drawer-item-title" data-testid="auth-user-name">
                {user.fullName}
              </div>
              <div className="drawer-item-artist">
                {user.email} · {savedPrintIds.length} tranh đã lưu
              </div>
            </div>
            <button
              type="button"
              className="chip-btn"
              onClick={() => {
                logout();
                setMyOrders([]);
                setGuestTab('login');
              }}
              data-testid="auth-logout-btn"
            >
              ĐĂNG XUẤT
            </button>
          </div>

          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={memberTab === 'orders'}
              className={`auth-tab-btn ${memberTab === 'orders' ? 'is-active' : ''}`}
              onClick={() => {
                setMemberTab('orders');
                loadMyOrders();
              }}
            >
              Đơn hàng của tôi ({myOrders.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={memberTab === 'profile'}
              className={`auth-tab-btn ${memberTab === 'profile' ? 'is-active' : ''}`}
              onClick={() => {
                setMemberTab('profile');
                setProfileNotice(null);
                setAuthError(null);
              }}
            >
              Hồ sơ
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={memberTab === 'lookup'}
              className={`auth-tab-btn ${memberTab === 'lookup' ? 'is-active' : ''}`}
              onClick={() => setMemberTab('lookup')}
            >
              Tra cứu mã
            </button>
          </div>

          {memberTab === 'orders' && (
            <div className="my-orders-list" data-testid="my-orders-list">
              {myOrdersLoading && (
                <p className="page-desc" style={{ marginTop: 0 }}>
                  Đang tải lịch sử đơn hàng…
                </p>
              )}
              {myOrdersError && (
                <p className="footer-error" role="alert">
                  {myOrdersError}
                </p>
              )}
              {!myOrdersLoading && myOrders.length === 0 && (
                <p className="page-desc" style={{ marginTop: 0 }}>
                  Bạn chưa có đơn hàng nào gắn với tài khoản này. Các đơn đặt
                  khi đăng nhập sẽ hiển thị tự động tại đây.
                </p>
              )}
              {myOrders.map((order) => renderOrderCard(order, 'my'))}
            </div>
          )}

          {memberTab === 'profile' && (
            <form onSubmit={handleSaveProfile} noValidate>
              <div className="checkout-field">
                <label
                  htmlFor="profile-fullname"
                  className="checkout-label-mono"
                >
                  Họ và tên
                </label>
                <input
                  id="profile-fullname"
                  type="text"
                  className="checkout-input"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  required
                />
              </div>
              <div className="checkout-field">
                <label
                  htmlFor="profile-phone"
                  className="checkout-label-mono"
                >
                  Số điện thoại mặc định
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  className="checkout-input"
                  placeholder="0909 123 456"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                />
              </div>
              <div className="checkout-field">
                <label
                  htmlFor="profile-address"
                  className="checkout-label-mono"
                >
                  Địa chỉ giao hàng mặc định
                </label>
                <input
                  id="profile-address"
                  type="text"
                  className="checkout-input"
                  placeholder="Số nhà, đường, quận/huyện, tỉnh/TP"
                  value={profileAddress}
                  onChange={(e) => setProfileAddress(e.target.value)}
                />
              </div>
              {authError && (
                <p className="footer-error" role="alert">
                  {authError}
                </p>
              )}
              {profileNotice && (
                <p className="footer-subscribed" role="status">
                  {profileNotice}
                </p>
              )}
              <button
                type="submit"
                className="drawer-checkout-btn"
                style={{ marginTop: 10 }}
                disabled={profileSaving}
              >
                {profileSaving ? 'ĐANG LƯU…' : 'LƯU HỒ SƠ'}
              </button>
            </form>
          )}

          {memberTab === 'lookup' && renderOrderLookupPanel()}
        </div>
      </div>
    );
  }

  const contentMap: Record<
    Exclude<NavSectionModal, null | 'saved' | 'account'>,
    { title: string; paragraphs: string[] }
  > = {
    info: {
      title: "L'ARTIQUE — Mùa Nắng Hạ",
      paragraphs: [
        "L'ARTIQUE Việt Nam phát hành các ấn bản tranh in màu gouache giới hạn từ các họa sĩ độc lập trong nước. Bộ sưu tập Mùa Nắng Hạ quy tụ mười bảy bức tĩnh vật rực rỡ sắc nắng, trưng bày dọc hành lang mái vòm 3D ấm áp.",
        'Mỗi tác phẩm đều được in giclée theo đơn đặt hàng trên giấy mỹ thuật hoặc giấy cotton không axit chuẩn lưu trữ, kiểm duyệt thủ công và giao đi toàn quốc từ xưởng của chúng tôi tại Quận 1, TP. Hồ Chí Minh.',
      ],
    },
    auctions: {
      title: 'Đấu giá tại Phòng tranh',
      paragraphs: [
        'Các tác phẩm vẽ tay màu gouache nguyên bản trên giấy ép lạnh thuộc bộ sưu tập Mùa Nắng Hạ được mở phiên đấu giá cho nhà sưu tầm vào Chủ nhật đầu tiên hằng tháng tại TP. Hồ Chí Minh và trực tuyến.',
        'Các ấn bản in lưu trữ có chữ ký và đánh số luôn sẵn sàng đặt mua ngay tại hành lang 3D và mục Cửa hàng.',
      ],
    },
    help: {
      title: 'Giao hàng & Bảo quản',
      paragraphs: [
        'Phí giao hàng toàn quốc đồng giá 50.000 ₫, miễn phí cho đơn từ 2.000.000 ₫. Tranh không khung được cuộn trong giấy lụa bảo quản và giao trong 2–4 ngày làm việc; tranh có khung đóng thùng chống sốc giao trong 4–7 ngày làm việc.',
        'Hỗ trợ đổi trả trong 15 ngày với tranh không khung còn nguyên ống bảo vệ. Nên treo tranh nơi thoáng mát, tránh ánh nắng trực tiếp chiếu lâu dài.',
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
