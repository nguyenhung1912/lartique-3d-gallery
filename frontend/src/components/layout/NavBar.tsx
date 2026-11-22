import React from 'react';
import { CurrencyCode } from '../../data/prints';
import {
  AccountIcon,
  BagIcon,
  ChevronDownIcon,
  HeartIcon,
  SearchIcon,
} from '../common/Icons';

export type NavSectionModal = 'info' | 'auctions' | 'help' | 'account' | 'saved' | null;

interface NavBarProps {
  isSolid: boolean;
  activeView: 'gallery' | 'list' | 'page';
  currency: CurrencyCode;
  bagCount: number;
  savedCount: number;
  onGoGallery: () => void;
  onGoList: () => void;
  onOpenSearch: () => void;
  onCycleCurrency: () => void;
  onOpenBag: () => void;
  onOpenSection: (section: NavSectionModal) => void;
}

export function NavBar({
  isSolid,
  activeView,
  currency,
  bagCount,
  savedCount,
  onGoGallery,
  onGoList,
  onOpenSearch,
  onCycleCurrency,
  onOpenBag,
  onOpenSection,
}: NavBarProps) {
  // Nav children start after the 5 masked text lines (index 5, 6, 7...)
  const delayFor = (idx: number) =>
    ({ '--reveal-delay': `${250 + idx * 60}ms` }) as React.CSSProperties;

  return (
    <header className={`nav ${isSolid ? 'is-solid' : ''}`}>
      <button
        type="button"
        className="nav-logo nav-reveal"
        style={delayFor(5)}
        onClick={onGoGallery}
        aria-label="Zestwell — quay lại phòng trưng bày"
      >
        Zestwell
      </button>

      <nav className="nav-links nav-reveal" style={delayFor(6)} aria-label="Điều hướng chính">
        <button
          type="button"
          className={`nav-link ${activeView === 'gallery' ? 'is-active' : ''}`}
          onClick={onGoGallery}
        >
          Triển lãm
        </button>
        <button
          type="button"
          className={`nav-link ${activeView === 'list' ? 'is-active' : ''}`}
          onClick={onGoList}
        >
          Cửa hàng
        </button>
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
        <button
          type="button"
          className="nav-search"
          onClick={onOpenSearch}
          aria-label="Tìm kiếm tranh (Command K)"
        >
          <SearchIcon className="nav-search-icon" />
          <span className="nav-search-label">Tìm kiếm…</span>
          <kbd className="nav-kbd">⌘K</kbd>
        </button>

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
          aria-label="Tài khoản nhà sưu tầm"
        >
          <AccountIcon className="nav-icon-svg" />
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
          type="button"
          className="nav-icon-btn nav-bag-btn"
          onClick={onOpenBag}
          aria-label={`Mở giỏ hàng${bagCount > 0 ? `, ${bagCount} sản phẩm` : ''}`}
        >
          <BagIcon className="nav-icon-svg" />
          {bagCount > 0 && (
            <span className="nav-bag-badge" data-testid="bag-badge">
              {bagCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
