import React, { useId, useState } from 'react';
import { subscriberApi } from '../../api/subscriberApi';
import {
  CurrencyCode,
  PRINT_CATEGORIES,
  PrintCategoryFilter,
  PRINTS,
} from '../../data/prints';
import { ArrowUpIcon } from '../common/Icons';
import { NavSectionModal } from './NavBar';

const CURRENCY_LIST: readonly CurrencyCode[] = ['VND', 'USD', 'EUR'];

const TEAM_MEMBERS: readonly string[] = [
  'Võ Thị Thanh Tuyền',
  'Lê Đào Thu',
  'Nguyễn Khánh Toàn',
  'Trần Hoàng Thưởng',
  'Võ Thái Sơn',
  'Trần Minh Quang',
  'Hồ Văn Cường',
  'Nguyễn Thúy Hằng',
  'Trần Minh Quân',
  'Hoàng Mạnh Tiệp',
];

export interface SiteFooterProps {
  currency: CurrencyCode;
  printsCount?: number;
  savedCount: number;
  isVisible: boolean;
  extraClassName?: string;
  onGoGallery: () => void;
  onGoList: () => void;
  onSelectCategory?: (category: PrintCategoryFilter) => void;
  onOpenSearch: () => void;
  onSelectCurrency: (currency: CurrencyCode) => void;
  onOpenSection: (section: NavSectionModal) => void;
  onScrollTop: () => void;
}

export function SiteFooter({
  currency,
  printsCount = PRINTS.length,
  savedCount,
  isVisible,
  extraClassName = '',
  onGoGallery,
  onGoList,
  onSelectCategory,
  onOpenSearch,
  onSelectCurrency,
  onOpenSection,
  onScrollTop,
}: SiteFooterProps) {
  const emailInputId = useId();
  const [email, setEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [subscribedMessage, setSubscribedMessage] = useState<string | null>(null);

  const tabIndex = isVisible ? 0 : -1;

  const handleSubscribe = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setErrorMsg('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const result = await subscriberApi.subscribe(trimmed);
      setSubscribedMessage(
        result.alreadySubscribed
          ? `Email ${result.email} đã có trong danh sách nhận bản tin.`
          : `Đã đăng ký (${result.email}) — chúng tôi sẽ gửi tin khi ra mắt ấn bản mới.`,
      );
      setEmail('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể kết nối máy chủ, vui lòng thử lại sau.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className={`site-footer ${extraClassName}`} aria-label="Chân trang L'ARTIQUE">
      <div className="footer-inner">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <button
              type="button"
              className="footer-logo"
              onClick={onGoGallery}
              tabIndex={tabIndex}
            >
              L&apos;ARTIQUE
            </button>
            <p className="footer-blurb">
              Ấn bản tranh in gouache giới hạn từ các họa sĩ độc lập tại Việt Nam,
              in giclée theo đơn đặt hàng trên giấy mỹ thuật lưu trữ tại TP. Hồ Chí Minh.
            </p>

            <div className="footer-dispatch">
              <label htmlFor={emailInputId} className="footer-col-label">
                Bản tin sưu tầm
              </label>

              {subscribedMessage ? (
                <div className="footer-subscribed" role="status" data-testid="footer-subscribed">
                  {subscribedMessage}
                </div>
              ) : (
                <form className="footer-form" onSubmit={handleSubscribe} noValidate>
                  <input
                    id={emailInputId}
                    type="email"
                    className="footer-input"
                    placeholder="ban@lartique.vn"
                    value={email}
                    disabled={submitting}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    aria-invalid={Boolean(errorMsg)}
                    tabIndex={tabIndex}
                  />
                  <button
                    type="submit"
                    className="footer-submit-btn"
                    disabled={submitting}
                    tabIndex={tabIndex}
                  >
                    {submitting ? 'ĐANG GỬI…' : 'ĐĂNG KÝ →'}
                  </button>
                </form>
              )}

              {errorMsg && (
                <p className="footer-error" role="alert" data-testid="footer-email-error">
                  {errorMsg}
                </p>
              )}
            </div>
          </div>

          <div className="footer-col">
            <div className="footer-col-label">Triển lãm</div>
            <ul className="footer-link-list">
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={onGoGallery}
                  tabIndex={tabIndex}
                >
                  Hành lang 3D
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={onGoList}
                  tabIndex={tabIndex}
                >
                  Tất cả tác phẩm ({String(printsCount).padStart(2, '0')})
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={onOpenSearch}
                  tabIndex={tabIndex}
                >
                  Tìm kiếm lưu trữ
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => onOpenSection('saved')}
                  tabIndex={tabIndex}
                >
                  Tranh đã lưu{savedCount > 0 ? ` (${savedCount})` : ''}
                </button>
              </li>
            </ul>

            <div className="footer-sub-categories">
              <div className="footer-col-label" style={{ marginTop: 18 }}>
                Danh mục
              </div>
              <ul className="footer-link-list">
                {PRINT_CATEGORIES.map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      className="footer-link"
                      onClick={() =>
                        onSelectCategory ? onSelectCategory(cat.id) : onGoList()
                      }
                      tabIndex={tabIndex}
                    >
                      {cat.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="footer-col">
            <div className="footer-col-label">Studio &amp; Hỗ trợ</div>
            <ul className="footer-link-list">
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => onOpenSection('info')}
                  tabIndex={tabIndex}
                >
                  Về L&apos;ARTIQUE
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => onOpenSection('auctions')}
                  tabIndex={tabIndex}
                >
                  Đấu giá tại Studio
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => onOpenSection('help')}
                  tabIndex={tabIndex}
                >
                  Giao hàng &amp; Đổi trả
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => onOpenSection('account')}
                  tabIndex={tabIndex}
                >
                  Tài khoản sưu tầm
                </button>
              </li>
            </ul>
          </div>

          <div className="footer-col">
            <div className="footer-col-label">Xưởng &amp; Phòng tranh</div>
            <p className="footer-meta-line">45 Đồng Khởi, Quận 1, TP. Hồ Chí Minh</p>
            <p className="footer-meta-line footer-meta-muted">
              Giấy mỹ thuật &amp; Fine Art Cotton 200–310 gsm
            </p>

            <div className="footer-currency-block">
              <div className="footer-col-label">Tiền tệ</div>
              <div
                className="footer-currency-row"
                role="radiogroup"
                aria-label="Chọn đơn vị tiền tệ ở chân trang"
              >
                {CURRENCY_LIST.map((code) => (
                  <button
                    key={code}
                    type="button"
                    role="radio"
                    aria-checked={currency === code}
                    className={`footer-currency-chip ${currency === code ? 'is-selected' : ''}`}
                    onClick={() => onSelectCurrency(code)}
                    tabIndex={tabIndex}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="footer-credits" aria-label="Thông tin nhóm thực hiện">
          <div className="footer-credits-meta">
            <div className="footer-credits-title">NHÓM 7</div>
            <dl className="footer-credits-dl">
              <div className="footer-credits-row">
                <dt className="footer-credits-dt">Môn</dt>
                <dd className="footer-credits-dd">Thương mại điện tử</dd>
              </div>
              <div className="footer-credits-row">
                <dt className="footer-credits-dt">Giảng viên</dt>
                <dd className="footer-credits-dd">TS. Vũ Thị Nữ</dd>
              </div>
              <div className="footer-credits-row">
                <dt className="footer-credits-dt">Email</dt>
                <dd className="footer-credits-dd">
                  <a
                    href="mailto:vtttuyen16082005@gmail.com"
                    className="footer-credits-email"
                    tabIndex={tabIndex}
                  >
                    vtttuyen16082005@gmail.com
                  </a>
                </dd>
              </div>
            </dl>
          </div>

          <div className="footer-credits-members">
            <div className="footer-credits-label">Thành viên thực hiện (10)</div>
            <ol className="footer-member-grid">
              {TEAM_MEMBERS.map((member, index) => (
                <li key={member} className="footer-member-item">
                  <span className="footer-member-num" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="footer-member-name">{member}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="footer-bottom">
          <div className="footer-colophon">
            <span>© 2026 L&apos;ARTIQUE VIỆT NAM</span>
            <span aria-hidden="true">·</span>
            <span>MÙA NẮNG HẠ</span>
            <span aria-hidden="true">·</span>
            <span>NHÓM 7</span>
          </div>

          <div className="footer-bottom-actions">
            <button
              type="button"
              className="footer-action-link"
              onClick={onScrollTop}
              tabIndex={tabIndex}
            >
              LÊN ĐẦU TRANG ↑
            </button>
            <button
              type="button"
              className="footer-action-link"
              onClick={onGoGallery}
              tabIndex={tabIndex}
            >
              VỀ PHÒNG 3D →
            </button>
            <button
              type="button"
              className="footer-scroll-up-btn"
              onClick={onScrollTop}
              aria-label="Cuộn lên đầu trang"
              title="Cuộn lên đầu trang"
              tabIndex={tabIndex}
              data-testid="footer-scroll-up-btn"
            >
              <ArrowUpIcon className="scroll-arrow-svg is-up" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
