export type CurrencyCode = 'USD' | 'EUR' | 'GBP';

export interface CurrencyInfo {
  code: CurrencyCode;
  symbol: string;
  rate: number;
}

export interface PrintItem {
  id: number;
  title: string;
  artist: string;
  year: number;
  price: number;
  description: string;
}

export interface FrameOption {
  id: string;
  label: string;
  borderColor: string | null;
  borderWidthW: number;
  extraPrice: number;
}

export interface AccordionInfo {
  id: string;
  title: string;
  body: string;
}

export interface CatalogOptions {
  paperOptions: readonly string[];
  sizeOptions: readonly string[];
  signatureOptions: readonly string[];
  frameOptions: readonly FrameOption[];
  accordions: readonly AccordionInfo[];
}

export interface CartLineItemRequest {
  printId: number;
  paper: string;
  size: string;
  signature: string;
  frame: string;
  quantity: number;
}

export interface CalculatedLineItem extends CartLineItemRequest {
  key: string;
  title: string;
  artist: string;
  basePrice: number;
  unitPrice: number;
  totalPrice: number;
}

export interface OrderCalculationSummary {
  items: CalculatedLineItem[];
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

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  statusCode?: number;
  timestamp: string;
}
