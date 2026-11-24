import { apiClient } from './client.js';
import { CurrencyCode } from '../data/prints.js';

export type PaymentMethod = 'COD' | 'VIETQR';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED';
export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PRINTING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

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

export interface CreateOrderPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  note?: string;
  currency: CurrencyCode;
  paymentMethod: PaymentMethod;
  items: OrderCalculationItem[];
}

export interface OrderItemRecord {
  id: string;
  printId: number;
  title: string;
  artist: string;
  paper: string;
  size: string;
  signature: string;
  frame: string;
  quantity: number;
  unitPriceUsd: number;
  lineTotalUsd: number;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  note: string | null;
  currency: CurrencyCode;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  subtotalUsd: number;
  shippingUsd: number;
  taxUsd: number;
  totalUsd: number;
  convertedTotal: number;
  createdAt: string;
  updatedAt: string;
  items: OrderItemRecord[];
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

  async create(payload: CreateOrderPayload): Promise<OrderRecord> {
    return apiClient<OrderRecord>('/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getByCode(orderCode: string): Promise<OrderRecord> {
    return apiClient<OrderRecord>(
      `/orders/${encodeURIComponent(orderCode.trim().toUpperCase())}`,
    );
  },

  async getMyOrders(): Promise<OrderRecord[]> {
    return apiClient<OrderRecord[]>('/orders/my');
  },

  async confirmPayment(orderCode: string): Promise<OrderRecord> {
    return apiClient<OrderRecord>(
      `/orders/${encodeURIComponent(orderCode.trim().toUpperCase())}/confirm-payment`,
      {
        method: 'POST',
      },
    );
  },
};
