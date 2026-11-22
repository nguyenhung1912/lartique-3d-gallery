import { apiClient } from './client.js';
import { CurrencyCode } from '../data/prints.js';

export interface OrderCalculationItem {
  printId: number;
  paper: string;
  size: string;
  signature: string;
  frame: string;
  quantity: number;
}

export interface CalculatedItem extends OrderCalculationItem {
  key: string;
  title: string;
  artist: string;
  basePrice: number;
  unitPrice: number;
  totalPrice: number;
}

export interface OrderCalculationResult {
  items: CalculatedItem[];
  itemCount: number;
  subtotal: number;
  tax: number;
  shipping: number;
  total: number;
  currency: CurrencyCode;
  convertedSubtotal: number;
  convertedTax: number;
  convertedShipping: number;
  convertedTotal: number;
  freeShippingApplied: boolean;
}

export const orderApi = {
  async calculate(
    items: OrderCalculationItem[],
    currency: CurrencyCode = 'USD',
  ): Promise<OrderCalculationResult> {
    return apiClient<OrderCalculationResult>('/orders/calculate', {
      method: 'POST',
      body: JSON.stringify({ items, currency }),
    });
  },
};
