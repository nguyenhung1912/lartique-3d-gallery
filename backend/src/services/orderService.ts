import { BUSINESS_CONFIG } from '../config/constants.js';
import { FRAME_OPTIONS } from '../data/printsData.js';
import {
  CalculatedLineItem,
  CartLineItemRequest,
  CurrencyCode,
  OrderCalculationSummary,
} from '../types/index.js';
import { BadRequestError } from '../utils/errors.js';
import { currencyService } from './currencyService.js';
import { printService } from './printService.js';

export class OrderService {
  public async calculateOrder(
    items: CartLineItemRequest[],
    currency: CurrencyCode = 'USD',
  ): Promise<OrderCalculationSummary> {
    if (!Array.isArray(items) || items.length === 0) {
      throw new BadRequestError('Order items must be a non-empty array');
    }

    const calculatedItems: CalculatedLineItem[] = [];
    let subtotalUsd = 0;
    let itemCount = 0;

    for (const item of items) {
      if (!item.quantity || item.quantity <= 0) {
        throw new BadRequestError(
          `Invalid quantity for print ID ${item.printId}`,
        );
      }

      if (item.quantity > BUSINESS_CONFIG.MAX_ITEM_QUANTITY) {
        throw new BadRequestError(
          `Quantity cannot exceed ${BUSINESS_CONFIG.MAX_ITEM_QUANTITY} for print ID ${item.printId}`,
        );
      }

      const print = await printService.getPrintById(item.printId);

      const frameOption = FRAME_OPTIONS.find((f) => f.id === item.frame);
      const frameExtraPrice = frameOption ? frameOption.extraPrice : 0;

      const unitPriceUsd = print.price + frameExtraPrice;
      const lineTotalUsd = unitPriceUsd * item.quantity;

      subtotalUsd += lineTotalUsd;
      itemCount += item.quantity;

      const itemKey = `${item.printId}|${item.size}|${item.paper}|${item.signature}|${item.frame}`;

      calculatedItems.push({
        ...item,
        key: itemKey,
        title: print.title,
        artist: print.artist,
        basePrice: print.price,
        unitPrice: unitPriceUsd,
        totalPrice: lineTotalUsd,
      });
    }

    const freeShippingApplied =
      subtotalUsd >= BUSINESS_CONFIG.FREE_SHIPPING_THRESHOLD_USD;
    const shippingUsd = freeShippingApplied
      ? 0
      : BUSINESS_CONFIG.STANDARD_SHIPPING_USD;
    const taxUsd = Math.round(subtotalUsd * BUSINESS_CONFIG.TAX_RATE * 100) / 100;
    const totalUsd = Math.round((subtotalUsd + taxUsd + shippingUsd) * 100) / 100;

    const rate = (await currencyService.getCurrency(currency)).rate;

    return {
      items: calculatedItems,
      itemCount,
      subtotal: subtotalUsd,
      tax: taxUsd,
      shipping: shippingUsd,
      total: totalUsd,
      currency,
      convertedSubtotal: Math.round(subtotalUsd * rate * 100) / 100,
      convertedTax: Math.round(taxUsd * rate * 100) / 100,
      convertedShipping: Math.round(shippingUsd * rate * 100) / 100,
      convertedTotal: Math.round(totalUsd * rate * 100) / 100,
      freeShippingApplied,
    };
  }
}

export const orderService = new OrderService();
