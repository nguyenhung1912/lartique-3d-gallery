import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { disconnectDatabase, prisma } from '../config/prisma.js';
import { currencyService } from './currencyService.js';
import { orderService } from './orderService.js';
import { printService } from './printService.js';

after(async () => {
  await disconnectDatabase();
});

test('printService returns all 17 Vietnamese prints and supports pagination', async () => {
  const all = await printService.getAllPrints();
  assert.equal(all.length, 17);

  const print0 = await printService.getPrintById(0);
  assert.equal(print0.title, 'Chanh Vàng Khăn Ca-rô');
  assert.equal(print0.artist, 'Minh Khuê');
  assert.equal(print0.price, 60);

  const print9 = await printService.getPrintById(9);
  assert.equal(print9.title, 'Quả Sung & Bình Gốm Xanh');
  assert.equal(print9.imageUrl, '/src/assets/prints/print-9.svg');

  const page2 = await printService.getAllPrints({ page: 2, limit: 10 });
  assert.equal(page2.length, 7);
  assert.equal(page2[0].id, 10);
});

test('currencyService correctly retrieves VND/USD/EUR exchange rates and converts amounts', async () => {
  const currencies = await currencyService.getAllCurrencies();
  assert.equal(currencies.length, 3);
  assert.equal(currencies[0].code, 'VND');

  const vnd = await currencyService.getCurrency('VND');
  assert.equal(vnd.rate, 25000);

  const convertedVnd = await currencyService.convert(60, 'VND');
  assert.equal(convertedVnd, 1500000);

  const convertedEur = await currencyService.convert(100, 'EUR');
  assert.equal(convertedEur, 92);
});

test('orderService correctly calculates line items, extra frame pricing, tax, and VN shipping threshold', async () => {
  // Subtotal $60 (1.500.000 ₫) < $80 (2.000.000 ₫) -> standard shipping $2 (50.000 ₫)
  const resultStandard = await orderService.calculateOrder(
    [
      {
        printId: 0,
        paper: 'Giấy mỹ thuật',
        size: '30 × 42 cm (A3)',
        signature: 'Không chữ ký',
        frame: 'Unframed', // extraPrice: 0
        quantity: 1, // basePrice: $60
      },
    ],
    'VND',
  );

  assert.equal(resultStandard.subtotal, 60);
  assert.equal(resultStandard.shipping, 2);
  assert.equal(resultStandard.freeShippingApplied, false);
  assert.equal(resultStandard.tax, 4.8); // 8% of 60
  assert.equal(resultStandard.total, 66.8); // 60 + 2 + 4.8
  assert.equal(resultStandard.convertedSubtotal, 1500000);
  assert.equal(resultStandard.convertedShipping, 50000);

  // Frame ($30) + print ($60) = $90 (2.250.000 ₫) >= $80 (2.000.000 ₫) -> Free Shipping
  const resultFreeShip = await orderService.calculateOrder(
    [
      {
        printId: 0,
        paper: 'Giấy mỹ thuật',
        size: '30 × 42 cm (A3)',
        signature: 'Không chữ ký',
        frame: 'Classic Frame', // extraPrice: 30 -> unitPrice: 90
        quantity: 1,
      },
    ],
    'VND',
  );

  assert.equal(resultFreeShip.subtotal, 90);
  assert.equal(resultFreeShip.shipping, 0);
  assert.equal(resultFreeShip.freeShippingApplied, true);
  assert.equal(resultFreeShip.tax, 7.2);
  assert.equal(resultFreeShip.total, 97.2);
});

test('orderService creates, retrieves, and confirms payment for a real VND order', async () => {
  await assert.rejects(
    () =>
      orderService.createOrder({
        customerName: 'A',
        customerEmail: 'invalid-email',
        customerPhone: '123',
        shippingAddress: 'VN',
        paymentMethod: 'COD',
        currency: 'VND',
        items: [],
      }),
    /họ tên/i,
  );

  const created = await orderService.createOrder({
    customerName: 'Nguyễn Minh Anh',
    customerEmail: 'minhanh@example.com',
    customerPhone: '0909123456',
    shippingAddress: '123 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh',
    note: 'Giao giờ hành chính',
    paymentMethod: 'VIETQR',
    currency: 'VND',
    items: [
      {
        printId: 0,
        paper: 'Giấy mỹ thuật',
        size: '30 × 42 cm (A3)',
        signature: 'Không chữ ký',
        frame: 'Classic Frame',
        quantity: 1,
      },
    ],
  });

  assert.match(created.orderCode, /^ZW-\d{6}-[A-F0-9]{4}$/);
  assert.equal(created.currency, 'VND');
  assert.equal(created.subtotalUsd, 90);
  assert.equal(created.shippingUsd, 0);
  assert.equal(created.taxUsd, 7.2);
  assert.equal(created.totalUsd, 97.2);
  assert.equal(created.convertedTotal, 2430000);
  assert.equal(created.paymentStatus, 'PENDING');
  assert.equal(created.orderStatus, 'PENDING');
  assert.equal(created.items.length, 1);

  if (prisma) {
    try {
      const fetched = await orderService.getOrderByCode(created.orderCode);
      assert.equal(fetched.orderCode, created.orderCode);
      assert.equal(fetched.customerEmail, 'minhanh@example.com');

      const reported = await orderService.confirmSandboxPayment(created.orderCode);
      assert.equal(reported.paymentStatus, 'PENDING');
      assert.equal(reported.orderStatus, 'PENDING');
      assert.match(reported.note ?? '', /chờ đối soát ngân hàng/);
    } finally {
      await prisma.order.delete({ where: { orderCode: created.orderCode } });
      await prisma.print.update({
        where: { id: 0 },
        data: { stock: { increment: 1 } },
      });
    }
  }
});
