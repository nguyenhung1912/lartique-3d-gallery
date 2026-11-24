import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { disconnectDatabase, prisma } from '../config/prisma.js';
import { currencyService } from './currencyService.js';
import { orderService } from './orderService.js';
import { printService } from './printService.js';

after(async () => {
  await disconnectDatabase();
});

test('printService returns all 9 prints and can retrieve a print by ID', async () => {
  const all = await printService.getAllPrints();
  assert.equal(all.length, 9);

  const print0 = await printService.getPrintById(0);
  assert.equal(print0.title, 'Lemons on Gingham');
  assert.equal(print0.price, 60);
});

test('currencyService correctly retrieves exchange rates and converts amounts', async () => {
  const currencies = await currencyService.getAllCurrencies();
  assert.equal(currencies.length, 3);

  const usd = await currencyService.getCurrency('USD');
  assert.equal(usd.rate, 1.0);

  const convertedEur = await currencyService.convert(100, 'EUR');
  assert.equal(convertedEur, 92);
});

test('orderService correctly calculates line items, extra frame pricing, tax, and free shipping threshold', async () => {
  // Test with subtotal < $100 -> standard shipping ($15) applies
  const resultStandard = await orderService.calculateOrder(
    [
      {
        printId: 0,
        paper: 'Giấy mỹ thuật',
        size: '11.7 × 16.5" (A3)',
        signature: 'Không chữ ký',
        frame: 'Unframed', // extraPrice: 0
        quantity: 1, // basePrice: $60
      },
    ],
    'USD',
  );

  assert.equal(resultStandard.subtotal, 60);
  assert.equal(resultStandard.shipping, 15);
  assert.equal(resultStandard.freeShippingApplied, false);
  assert.equal(resultStandard.tax, 4.8); // 8% of 60
  assert.equal(resultStandard.total, 79.8); // 60 + 15 + 4.8

  // Test with frame ($30) + quantity 2 -> subtotal = ($60 + $30) * 2 = $180 >= $100 -> Free Shipping
  const resultFreeShip = await orderService.calculateOrder(
    [
      {
        printId: 0,
        paper: 'Giấy mỹ thuật',
        size: '11.7 × 16.5" (A3)',
        signature: 'Không chữ ký',
        frame: 'Classic Frame', // extraPrice: 30 -> unitPrice: 90
        quantity: 2,
      },
    ],
    'USD',
  );

  assert.equal(resultFreeShip.subtotal, 180);
  assert.equal(resultFreeShip.shipping, 0);
  assert.equal(resultFreeShip.freeShippingApplied, true);
  assert.equal(resultFreeShip.tax, 14.4); // 8% of 180
  assert.equal(resultFreeShip.total, 194.4);
});

test('orderService creates, retrieves, and confirms payment for a real order', async () => {
  await assert.rejects(
    () =>
      orderService.createOrder({
        customerName: 'A',
        customerEmail: 'invalid-email',
        customerPhone: '123',
        shippingAddress: 'VN',
        paymentMethod: 'COD',
        currency: 'USD',
        items: [],
      }),
    /họ tên/i,
  );

  const created = await orderService.createOrder({
    customerName: 'Nguyễn Minh Anh',
    customerEmail: 'minhanh@example.com',
    customerPhone: '0909123456',
    shippingAddress: '123 Nguyễn Huệ, Quận 1, TP.HCM',
    note: 'Giao giờ hành chính',
    paymentMethod: 'VIETQR',
    currency: 'USD',
    items: [
      {
        printId: 0,
        paper: 'Giấy mỹ thuật',
        size: '11.7 × 16.5" (A3)',
        signature: 'Không chữ ký',
        frame: 'Classic Frame',
        quantity: 1,
      },
    ],
  });

  assert.match(created.orderCode, /^ZW-\d{6}-[A-F0-9]{4}$/);
  assert.equal(created.subtotalUsd, 90);
  assert.equal(created.shippingUsd, 15);
  assert.equal(created.taxUsd, 7.2);
  assert.equal(created.totalUsd, 112.2);
  assert.equal(created.paymentStatus, 'PENDING');
  assert.equal(created.orderStatus, 'PENDING');
  assert.equal(created.items.length, 1);

  if (prisma) {
    try {
      const fetched = await orderService.getOrderByCode(created.orderCode);
      assert.equal(fetched.orderCode, created.orderCode);
      assert.equal(fetched.customerEmail, 'minhanh@example.com');

      const paid = await orderService.confirmSandboxPayment(created.orderCode);
      assert.equal(paid.paymentStatus, 'PAID');
      assert.equal(paid.orderStatus, 'CONFIRMED');
    } finally {
      // Clean up test order and restore stock in Neon
      await prisma.order.delete({ where: { orderCode: created.orderCode } });
      await prisma.print.update({
        where: { id: 0 },
        data: { stock: { increment: 1 } },
      });
    }
  }
});
