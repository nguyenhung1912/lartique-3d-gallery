import React from 'react';
import { CurrencyRateMap } from '../../context/ShopContext';
import {
  CURRENCIES,
  CurrencyCode,
  getArtworkStory,
  PRINTS,
  PrintItem,
} from '../../data/prints';
import { FocusedPlaqueState, PillState } from '../../scene/GalleryScene';
import { formatMoney } from '../../utils/galleryMath';
import { ArrowDownIcon, ArrowLeftIcon, ArrowRightIcon } from '../common/Icons';

interface GalleryHudProps {
  isHidden: boolean;
  isFocused: boolean;
  focusedPlaque?: FocusedPlaqueState | null;
  prints?: readonly PrintItem[];
  currencies?: CurrencyRateMap;
  currency?: CurrencyCode;
  activeMode: 'gallery' | 'list';
  pill: PillState;
  onPrev: () => void;
  onNext: () => void;
  onSelectGallery: () => void;
  onSelectList: () => void;
  onScrollToFooter?: () => void;
}

export function GalleryHud({
  isHidden,
  isFocused,
  focusedPlaque = null,
  prints = PRINTS,
  currencies = CURRENCIES,
  currency = 'VND',
  activeMode,
  pill,
  onPrev,
  onNext,
  onSelectGallery,
  onSelectList,
  onScrollToFooter,
}: GalleryHudProps) {
  const focusedPrint = focusedPlaque
    ? (prints.find((p) => p.id === focusedPlaque.printId) ??
      PRINTS[focusedPlaque.printId] ??
      null)
    : null;
  const focusedStory = focusedPrint ? getArtworkStory(focusedPrint) : null;
  const delayFor = (idx: number) =>
    ({ '--reveal-delay': `${250 + idx * 60}ms` }) as React.CSSProperties;

  const hintLine1 = isFocused
    ? 'Bấm vào tranh để mở chi tiết'
    : 'Cuộn hoặc kéo để dạo quanh';
  const hintLine2 = isFocused
    ? 'Nhấn Esc hoặc bấm ra ngoài để lùi lại'
    : 'Bấm vào tranh để xem gần hơn';

  return (
    <>
      <div className={`gui ${isHidden ? 'is-hidden' : ''}`} aria-hidden={isHidden}>
        <div className="gui-arrows">
          <button
            type="button"
            className="gui-arrow-btn"
            onClick={onPrev}
            aria-label="Tác phẩm trước"
            tabIndex={isHidden ? -1 : 0}
          >
            <ArrowLeftIcon className="gui-arrow-svg" />
          </button>
          <button
            type="button"
            className="gui-arrow-btn"
            onClick={onNext}
            aria-label="Tác phẩm tiếp theo"
            tabIndex={isHidden ? -1 : 0}
          >
            <ArrowRightIcon className="gui-arrow-svg" />
          </button>
        </div>

        <div className="gui-hint" data-testid="gallery-hint">
          <span className="mask-line">
            <span className="reveal-inner" style={delayFor(0)}>
              {hintLine1}
            </span>
          </span>
          <span className="mask-line">
            <span className="reveal-inner" style={delayFor(1)}>
              {hintLine2}
            </span>
          </span>
        </div>

        <div className="gui-toggle" role="group" aria-label="Chế độ xem">
          <button
            type="button"
            className={`gui-toggle-btn ${activeMode === 'gallery' ? 'is-active' : ''}`}
            onClick={onSelectGallery}
            aria-pressed={activeMode === 'gallery'}
            tabIndex={isHidden ? -1 : 0}
          >
            PHÒNG 3D
          </button>
          <button
            type="button"
            className={`gui-toggle-btn ${activeMode === 'list' ? 'is-active' : ''}`}
            onClick={onSelectList}
            aria-pressed={activeMode === 'list'}
            tabIndex={isHidden ? -1 : 0}
          >
            DANH SÁCH
          </button>
        </div>

        <div className="gui-caption">
          <p className="gui-kicker">
            <span className="mask-line">
              <span className="reveal-inner" style={delayFor(2)}>
                BẠN ĐANG DẠO BƯỚC QUA BỘ SƯU TẬP
              </span>
            </span>
          </p>

          <div className="gui-headline-row">
            <span className="mask-line">
              <span className="reveal-inner" style={delayFor(3)}>
                <h1 className="gui-headline">
                  <span className="gui-headline-word gui-headline-prefix">
                    MÙA
                    <svg
                      className="gui-headline-sun"
                      viewBox="0 0 36 36"
                      aria-hidden="true"
                    >
                      <path
                        d="M18 2L20.8 11.4L29.3 6.7L24.6 15.2L34 18L24.6 20.8L29.3 29.3L20.8 24.6L18 34L15.2 24.6L6.7 29.3L11.4 20.8L2 18L11.4 15.2L6.7 6.7L15.2 11.4Z"
                        fill="currentColor"
                      />
                    </svg>
                  </span>
                  <span className="gui-headline-word gui-headline-accent">
                    <span className="gui-headline-accent-text">Nắng Hạ</span>
                    <svg
                      className="gui-headline-brush"
                      viewBox="0 0 320 20"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M6 7.5C108 14.5 224 14 314 6.5"
                        fill="none"
                        stroke="url(#sunBrushGrad)"
                        strokeWidth="5"
                        strokeLinecap="round"
                      />
                      <defs>
                        <linearGradient
                          id="sunBrushGrad"
                          x1="0%"
                          y1="0%"
                          x2="100%"
                          y2="0%"
                        >
                          <stop offset="0%" stopColor="#F4B942" />
                          <stop offset="52%" stopColor="#D96528" />
                          <stop offset="100%" stopColor="#B83B24" />
                        </linearGradient>
                      </defs>
                    </svg>
                  </span>
                </h1>
              </span>
            </span>

            <button
              type="button"
              className="gui-enter-link"
              onClick={onSelectList}
              tabIndex={isHidden ? -1 : 0}
            >
              <span className="mask-line-inline">
                <span className="reveal-inner" style={delayFor(4)}>
                  KHÁM PHÁ BỘ SƯU TẬP →
                </span>
              </span>
            </button>
          </div>
        </div>

        {onScrollToFooter && (
          <button
            type="button"
            className="gui-scroll-down-btn nav-reveal"
            style={delayFor(8)}
            onClick={onScrollToFooter}
            aria-label="Cuộn xuống chân trang"
            title="Cuộn xuống chân trang"
            tabIndex={isHidden ? -1 : 0}
            data-testid="scroll-to-footer-btn"
          >
            <ArrowDownIcon className="scroll-arrow-svg is-down" />
          </button>
        )}
      </div>

      {focusedPlaque && focusedPrint && !isHidden && (
        <>
          <div
            className="focused-dom-plaque"
            style={{
              left: `${focusedPlaque.left}px`,
              top: `${focusedPlaque.top}px`,
              maxWidth: `${Math.max(240, focusedPlaque.width + 40)}px`,
            }}
            data-testid="focused-dom-plaque"
          >
            <div className="focused-dom-artist">{focusedPrint.artist}</div>
            <div className="focused-dom-title">{focusedPrint.title}</div>
            <div className="focused-dom-meta">
              {focusedPrint.year} · BẢN IN ·{' '}
              {formatMoney(focusedPrint.price, currency, true, currencies)}
            </div>
          </div>

          {focusedStory && (
            <aside
              key={focusedPrint.id}
              className="artwork-story-card"
              aria-label={`Câu chuyện tác phẩm ${focusedPrint.title}`}
              data-testid="artwork-story-card"
            >
              <div className="artwork-story-kicker">CÂU CHUYỆN TÁC PHẨM</div>
              <p className="artwork-story-inspiration">{focusedStory.inspiration}</p>

              <div className="artwork-story-meta-row">
                <span className="artwork-story-label">Bảng màu</span>
                <div className="artwork-story-palette">
                  <span className="artwork-story-swatches" aria-hidden="true">
                    {focusedStory.palette.map((hex) => (
                      <span
                        key={hex}
                        className="artwork-story-swatch"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </span>
                  <span className="artwork-story-value">{focusedStory.paletteLabel}</span>
                </div>
              </div>

              <div className="artwork-story-meta-row">
                <span className="artwork-story-label">Chất liệu</span>
                <span className="artwork-story-value">{focusedStory.medium}</span>
              </div>

              <p className="artwork-story-source">{focusedStory.sourceNote}</p>
            </aside>
          )}
        </>
      )}

      <div
        className={`open-pill ${pill.visible && !isHidden ? 'is-visible' : ''}`}
        style={{
          left: `${pill.x}px`,
          top: `${pill.y}px`,
        }}
        aria-hidden="true"
        data-testid="open-pill"
      >
        {pill.label ?? 'MỞ XEM TRANH'}
      </div>
    </>
  );
}
