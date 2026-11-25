export type CurrencyCode = 'VND' | 'USD' | 'EUR';

export interface CurrencyInfo {
  code: CurrencyCode;
  symbol: string;
  rate: number;
}

export type PrintCategoryId =
  | 'trai-cay'
  | 'hoa-binh-gom'
  | 'tra-chieu'
  | 'cua-so-nang';

export interface PrintCategoryInfo {
  id: PrintCategoryId;
  label: string;
  description: string;
}

export interface PrintItem {
  id: number;
  title: string;
  artist: string;
  year: number;
  price: number;
  category: PrintCategoryId;
  description: string;
  imageUrl?: string | null;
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
  categories: readonly PrintCategoryInfo[];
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

export type PaymentMethod = 'COD' | 'VIETQR';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED';
export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PRINTING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export interface JwtPayload {
  userId: string;
  email: string;
  role: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  address: string | null;
  role: string;
  savedPrintIds: number[];
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  address?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface UpdateProfileRequest {
  fullName?: string;
  phone?: string;
  address?: string;
}

export interface CreateOrderRequest {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  note?: string;
  currency?: CurrencyCode;
  paymentMethod: PaymentMethod;
  items: CartLineItemRequest[];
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

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  statusCode?: number;
  timestamp: string;
}
