import React, { useState } from 'react';
import { OrderCalculationResult } from '../../api/orderApi';
import { CurrencyRateMap } from '../../context/ShopContext';
import {
  CURRENCIES,
  CurrencyCode,
  FRAME_OPTIONS,
  PRINTS,
  PrintItem,
} from '../../data/prints';
import { BagLineItem, formatMoney, getBagSummary } from '../../utils/galleryMath';
import { TrashIcon } from '../common/Icons';
import { PrintCrop } from '../print/PrintCrop';

interface BagDrawerProps {
  isOpen: boolean;
  prints?: readonly PrintItem[];
  currencies?: CurrencyRateMap;
  items: BagLineItem[];
  lastAddedKey: string | null;
  lastAddedNonce: number;
  currency: CurrencyCode;
  orderSummary?: OrderCalculationResult | null;
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearBag: () => void;
}

export function BagDrawer({
  isOpen,
  prints = PRINTS,
  currencies = CURRENCIES,
  items,
  lastAddedKey,
  lastAddedNonce,
  currency,
  orderSummary,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearBag,
}: BagDrawerProps) {
  const [checkedOutRef, setCheckedOutRef] = useState<string | null>(null);
  const { subtotal } = getBagSummary(items);

  const handleCheckout = () => {
    if (items.length === 0) return;
    const orderNum = `ZW-${String(4100 + (items.length * 37) % 899)}`;
    setCheckedOutRef(orderNum);
    onClearBag();
  };

  const handleClose = () => {
    setCheckedOutRef(null);
    onClose();
  };

  return (
    <>
      <div
        className={`drawer-scrim ${isOpen ? 'is-open' : ''}`}
        onClick={handleClose}
        aria-hidden="true"
      />
      <aside
        className={`drawer ${isOpen ? 'is-open' : ''}`}
        aria-label="Giỏ hàng"
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div className="drawer-header">
          <h2 className="drawer-title">GIỎ HÀNG CỦA BẠN</h2>
          <button
            type="button"
            className="drawer-close"
            onClick={handleClose}
            aria-label="Đóng giỏ hàng"
            tabIndex={isOpen ? 0 : -1}
          >
            ×
          </button>
        </div>

        <div className="drawer-items">
          {checkedOutRef && items.length === 0 && (
            <div className="drawer-order-confirm" role="status">
              <div className="drawer-order-confirm-title">
                Đơn hàng {checkedOutRef} đã được xác nhận
              </div>
              <div className="drawer-order-confirm-meta">
                Các bản in Citrus Season của bạn đang được chuẩn bị trên giấy lưu trữ mờ mịn.
              </div>
            </div>
          )}

          {items.length === 0 ? (
            <div className="drawer-empty" data-testid="bag-empty">
              GIỎ HÀNG ĐANG TRỐNG
            </div>
          ) : (
            items.map((item) => {
              const print =
                prints.find((p) => p.id === item.printId) ??
                PRINTS[item.printId] ??
                PRINTS[0];
              const frameLabel =
                FRAME_OPTIONS.find((f) => f.id === item.frame)?.label ??
                item.frame;
              const isEntering = item.key === lastAddedKey && lastAddedNonce > 0;
              return (
                <div
                  key={`${item.key}-${isEntering ? lastAddedNonce : 0}`}
                  className={`drawer-item ${isEntering ? 'is-entering' : ''}`}
                  data-testid="bag-item"
                >
                  <PrintCrop printId={item.printId} className="drawer-thumb" />
                  <div className="drawer-item-info">
                    <div className="drawer-item-title">{print.title}</div>
                    <div className="drawer-item-artist">{print.artist}</div>
                    <div className="drawer-item-size">
                      {item.size} · {frameLabel}
                    </div>
                    <div className="drawer-item-controls">
                      <div className="drawer-stepper">
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() => onUpdateQty(item.key, -1)}
                          aria-label={`Giảm số lượng của ${print.title}`}
                          tabIndex={isOpen ? 0 : -1}
                        >
                          −
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() => onUpdateQty(item.key, 1)}
                          aria-label={`Tăng số lượng của ${print.title}`}
                          tabIndex={isOpen ? 0 : -1}
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        className="drawer-trash"
                        onClick={() => onRemoveItem(item.key)}
                        aria-label={`Xóa ${print.title} khỏi giỏ hàng`}
                        tabIndex={isOpen ? 0 : -1}
                      >
                        <TrashIcon className="nav-icon-svg" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="drawer-footer">
          <div className="drawer-subtotal-row">
            <span>Tạm tính</span>
            <span className="drawer-subtotal-val" data-testid="bag-subtotal">
              {formatMoney(
                orderSummary ? orderSummary.subtotal : subtotal,
                currency,
                true,
                currencies,
              )}
            </span>
          </div>
          {orderSummary && (
            <>
              <div className="drawer-subtotal-row" style={{ fontSize: '0.82rem', color: '#666', marginTop: '2px' }}>
                <span>Vận chuyển</span>
                <span>
                  {orderSummary.freeShippingApplied
                    ? 'Miễn phí'
                    : formatMoney(orderSummary.shipping, currency, true, currencies)}
                </span>
              </div>
              <div className="drawer-subtotal-row" style={{ fontSize: '0.82rem', color: '#666', marginTop: '2px' }}>
                <span>Thuế (8%)</span>
                <span>{formatMoney(orderSummary.tax, currency, true, currencies)}</span>
              </div>
              <div className="drawer-subtotal-row" style={{ fontWeight: 600, borderTop: '1px solid #e5e5e5', paddingTop: '6px', marginTop: '6px' }}>
                <span>Tổng cộng</span>
                <span>{formatMoney(orderSummary.total, currency, true, currencies)}</span>
              </div>
            </>
          )}
          <button
            type="button"
            className="drawer-checkout-btn"
            onClick={handleCheckout}
            disabled={items.length === 0}
            tabIndex={isOpen ? 0 : -1}
          >
            THANH TOÁN →
          </button>
        </div>
      </aside>
    </>
  );
}
