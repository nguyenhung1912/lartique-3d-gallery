import crypto from 'node:crypto';
import { BUSINESS_CONFIG } from '../config/constants.js';
import { prisma } from '../config/prisma.js';
import { FRAME_OPTIONS } from '../data/printsData.js';
import {
  CalculatedLineItem,
  CartLineItemRequest,
  CreateOrderRequest,
  CurrencyCode,
  OrderCalculationSummary,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../types/index.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';
import { currencyService } from './currencyService.js';
import { emailService } from './emailService.js';
import { printService } from './printService.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s().]{8,20}$/;
const VALID_PAYMENT_METHODS: readonly PaymentMethod[] = ['COD', 'VIETQR'];

function generateOrderCode(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `ZW-${yy}${mm}${dd}-${rand}`;
}

export class OrderService {
  public async calculateOrder(
    items: CartLineItemRequest[],
    currency: CurrencyCode = 'VND',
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

  public async createOrder(
    payload: CreateOrderRequest,
    userId?: string,
  ): Promise<OrderRecord> {
    const customerName = (payload.customerName || '').trim();
    const customerEmail = (payload.customerEmail || '').trim().toLowerCase();
    const customerPhone = (payload.customerPhone || '').trim();
    const shippingAddress = (payload.shippingAddress || '').trim();
    const note = payload.note?.trim() || null;
    const currency: CurrencyCode = payload.currency || 'VND';
    const paymentMethod: PaymentMethod = payload.paymentMethod || 'COD';

    if (customerName.length < 2) {
      throw new BadRequestError('Vui lòng nhập họ tên người nhận (tối thiểu 2 ký tự).');
    }
    if (!EMAIL_REGEX.test(customerEmail)) {
      throw new BadRequestError('Vui lòng nhập địa chỉ email hợp lệ.');
    }
    if (!PHONE_REGEX.test(customerPhone)) {
      throw new BadRequestError('Vui lòng nhập số điện thoại hợp lệ (8–20 ký tự).');
    }
    if (shippingAddress.length < 6) {
      throw new BadRequestError('Vui lòng nhập địa chỉ giao hàng chi tiết hơn.');
    }
    if (!VALID_PAYMENT_METHODS.includes(paymentMethod)) {
      throw new BadRequestError(`Phương thức thanh toán không hợp lệ: ${paymentMethod}`);
    }

    const summary = await this.calculateOrder(payload.items, currency);
    const orderCode = generateOrderCode();

    const paymentStatus: PaymentStatus = 'PENDING';
    const orderStatus: OrderStatus =
      paymentMethod === 'VIETQR' ? 'PENDING' : 'CONFIRMED';

    if (!prisma) {
      const now = new Date().toISOString();
      return {
        id: `local-${orderCode}`,
        orderCode,
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        note,
        currency,
        paymentMethod,
        paymentStatus,
        orderStatus,
        subtotalUsd: summary.subtotal,
        shippingUsd: summary.shipping,
        taxUsd: summary.tax,
        totalUsd: summary.total,
        convertedTotal: summary.convertedTotal,
        createdAt: now,
        updatedAt: now,
        items: summary.items.map((item, idx) => ({
          id: `item-${idx}`,
          printId: item.printId,
          title: item.title,
          artist: item.artist,
          paper: item.paper,
          size: item.size,
          signature: item.signature,
          frame: item.frame,
          quantity: item.quantity,
          unitPriceUsd: item.unitPrice,
          lineTotalUsd: item.totalPrice,
        })),
      };
    }

    const created = await prisma.$transaction(async (tx) => {
      // Aggregate quantity per printId to verify and decrement stock safely
      const qtyByPrintId = new Map<number, number>();
      for (const item of summary.items) {
        qtyByPrintId.set(
          item.printId,
          (qtyByPrintId.get(item.printId) ?? 0) + item.quantity,
        );
      }

      for (const [printId, requestedQty] of qtyByPrintId.entries()) {
        const dbPrint = await tx.print.findUnique({ where: { id: printId } });
        if (!dbPrint || !dbPrint.isActive) {
          throw new NotFoundError(`Tác phẩm ID ${printId} không còn khả dụng.`);
        }
        if (dbPrint.stock < requestedQty) {
          throw new BadRequestError(
            `Tác phẩm "${dbPrint.title}" chỉ còn ${dbPrint.stock} bản trong kho.`,
          );
        }
        await tx.print.update({
          where: { id: printId },
          data: { stock: { decrement: requestedQty } },
        });
      }

      return tx.order.create({
        data: {
          orderCode,
          userId: userId || null,
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          note,
          currency,
          paymentMethod,
          paymentStatus,
          orderStatus,
          subtotalUsd: summary.subtotal,
          shippingUsd: summary.shipping,
          taxUsd: summary.tax,
          totalUsd: summary.total,
          convertedTotal: summary.convertedTotal,
          items: {
            create: summary.items.map((item) => ({
              printId: item.printId,
              title: item.title,
              artist: item.artist,
              paper: item.paper,
              size: item.size,
              signature: item.signature,
              frame: item.frame,
              quantity: item.quantity,
              unitPriceUsd: item.unitPrice,
              lineTotalUsd: item.totalPrice,
            })),
          },
        },
        include: { items: true },
      });
    });

    const record = this.mapPrismaOrder(created);
    void emailService.sendOrderConfirmation(record);
    return record;
  }

  public async getOrdersByUser(
    userId: string,
    email?: string,
  ): Promise<OrderRecord[]> {
    if (!prisma) {
      return [];
    }

    const whereClause = email
      ? {
          OR: [{ userId }, { customerEmail: email.toLowerCase() }],
        }
      : { userId };

    const orders = await prisma.order.findMany({
      where: whereClause,
      include: { items: true },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    return orders.map((order) => this.mapPrismaOrder(order));
  }

  public async getOrderByCode(rawOrderCode: string): Promise<OrderRecord> {
    const orderCode = (rawOrderCode || '').trim().toUpperCase();
    if (!orderCode) {
      throw new BadRequestError('Vui lòng nhập mã đơn hàng.');
    }

    if (!prisma) {
      throw new NotFoundError(`Không tìm thấy đơn hàng ${orderCode}.`);
    }

    const found = await prisma.order.findUnique({
      where: { orderCode },
      include: { items: true },
    });

    if (!found) {
      throw new NotFoundError(`Không tìm thấy đơn hàng với mã "${orderCode}".`);
    }

    return this.mapPrismaOrder(found);
  }

  /**
   * Records a customer's manual VietQR transfer notice for manual bank reconciliation.
   * Deliberately does NOT mark paymentStatus as PAID — payment only becomes PAID
   * after real bank verification.
   */
  public async confirmSandboxPayment(rawOrderCode: string): Promise<OrderRecord> {
    const orderCode = (rawOrderCode || '').trim().toUpperCase();
    if (!orderCode) {
      throw new BadRequestError('Vui lòng cung cấp mã đơn hàng.');
    }

    if (!prisma) {
      throw new NotFoundError(`Không tìm thấy đơn hàng ${orderCode}.`);
    }

    const existing = await prisma.order.findUnique({
      where: { orderCode },
      include: { items: true },
    });

    if (!existing) {
      throw new NotFoundError(`Không tìm thấy đơn hàng với mã "${orderCode}".`);
    }

    if (existing.paymentStatus === 'PAID') {
      return this.mapPrismaOrder(existing);
    }

    const noticeTag = '[Khách báo đã chuyển khoản — chờ đối soát ngân hàng]';
    const currentNote = (existing.note || '').trim();
    const nextNote = currentNote.includes(noticeTag)
      ? currentNote
      : currentNote
        ? `${currentNote}\n${noticeTag}`
        : noticeTag;

    const updated = await prisma.order.update({
      where: { orderCode },
      data: {
        note: nextNote,
      },
      include: { items: true },
    });

    return this.mapPrismaOrder(updated);
  }

  private mapPrismaOrder(order: {
    id: string;
    orderCode: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: string;
    note: string | null;
    currency: string;
    paymentMethod: string;
    paymentStatus: string;
    orderStatus: string;
    subtotalUsd: number;
    shippingUsd: number;
    taxUsd: number;
    totalUsd: number;
    convertedTotal: number;
    createdAt: Date;
    updatedAt: Date;
    items: {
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
    }[];
  }): OrderRecord {
    return {
      id: order.id,
      orderCode: order.orderCode,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      shippingAddress: order.shippingAddress,
      note: order.note,
      currency: order.currency as CurrencyCode,
      paymentMethod: order.paymentMethod as PaymentMethod,
      paymentStatus: order.paymentStatus as PaymentStatus,
      orderStatus: order.orderStatus as OrderStatus,
      subtotalUsd: order.subtotalUsd,
      shippingUsd: order.shippingUsd,
      taxUsd: order.taxUsd,
      totalUsd: order.totalUsd,
      convertedTotal: order.convertedTotal,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      items: order.items.map((item) => ({
        id: item.id,
        printId: item.printId,
        title: item.title,
        artist: item.artist,
        paper: item.paper,
        size: item.size,
        signature: item.signature,
        frame: item.frame,
        quantity: item.quantity,
        unitPriceUsd: item.unitPriceUsd,
        lineTotalUsd: item.lineTotalUsd,
      })),
    };
  }
}

export const orderService = new OrderService();
