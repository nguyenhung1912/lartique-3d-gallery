import { ENV } from '../config/env.js';
import { OrderRecord } from '../types/index.js';

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

function formatOrderAmount(usdAmount: number, currency: string): string {
  if (currency === 'VND') {
    const vnd = Math.round(usdAmount * 25000);
    return `${vnd.toLocaleString('vi-VN')} ₫`;
  }
  if (currency === 'EUR') {
    return `€${(Math.round(usdAmount * 0.92 * 100) / 100).toFixed(2)}`;
  }
  return `$${usdAmount.toFixed(2)}`;
}

async function sendEmail({ to, subject, html }: SendEmailInput): Promise<boolean> {
  if (!ENV.RESEND_API_KEY) {
    if (ENV.NODE_ENV !== 'test') {
      console.log(
        `[Email Preview — RESEND_API_KEY chưa cấu hình] To: ${to} | Subject: ${subject}`,
      );
    }
    return false;
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ENV.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: ENV.EMAIL_FROM,
        to: [to],
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      console.warn(
        `[EmailService] Resend returned ${res.status}: ${errBody.slice(0, 200)}`,
      );
      return false;
    }

    return true;
  } catch (error) {
    console.warn('[EmailService] Failed to send email:', error);
    return false;
  }
}

export const emailService = {
  async sendOrderConfirmation(order: OrderRecord): Promise<boolean> {
    const itemsHtml = order.items
      .map(
        (item) =>
          `<li style="margin-bottom:6px;"><strong>${item.title}</strong> (${item.size}, ${item.frame}) × ${item.quantity} — ${formatOrderAmount(item.lineTotalUsd, order.currency)}</li>`,
      )
      .join('');

    const paymentLabel =
      order.paymentMethod === 'VIETQR'
        ? 'Chuyển khoản ngân hàng (VietQR)'
        : 'Thanh toán khi nhận hàng (COD)';

    const html = `
      <div style="font-family:Georgia,serif;color:#1D1B24;max-width:560px;margin:0 auto;padding:24px;background:#FAF4E8;border:1px solid #D9CEBE;">
        <h2 style="margin:0 0 8px;letter-spacing:0.06em;">L'ARTIQUE — MÙA NẮNG HẠ</h2>
        <p style="margin:0 0 16px;color:#5A5568;">Cảm ơn ${order.customerName} đã đặt tranh tại L'ARTIQUE Studio Việt Nam.</p>
        <div style="padding:12px 16px;background:#FFFDF7;border:1px solid #D9CEBE;margin-bottom:16px;">
          <div style="font-size:12px;color:#5A5568;text-transform:uppercase;">Mã đơn hàng</div>
          <div style="font-size:20px;font-weight:bold;letter-spacing:0.05em;">${order.orderCode}</div>
        </div>
        <p><strong>Phương thức thanh toán:</strong> ${paymentLabel}</p>
        <p><strong>Địa chỉ giao hàng:</strong> ${order.shippingAddress}</p>
        <ul style="padding-left:18px;">${itemsHtml}</ul>
        <p style="border-top:1px solid #D9CEBE;padding-top:12px;">
          <strong>Tổng cộng:</strong> ${formatOrderAmount(order.totalUsd, order.currency)}
        </p>
        <p style="font-size:12px;color:#5A5568;margin-top:16px;">L'ARTIQUE Studio · 45 Đồng Khởi, Quận 1, TP. Hồ Chí Minh</p>
      </div>
    `;

    return sendEmail({
      to: order.customerEmail,
      subject: `[L'ARTIQUE] Xác nhận đơn hàng ${order.orderCode}`,
      html,
    });
  },

  async sendPaymentConfirmed(order: OrderRecord): Promise<boolean> {
    const html = `
      <div style="font-family:Georgia,serif;color:#1D1B24;max-width:560px;margin:0 auto;padding:24px;background:#FAF4E8;border:1px solid #D9CEBE;">
        <h2 style="margin:0 0 8px;letter-spacing:0.06em;">L'ARTIQUE — THANH TOÁN THÀNH CÔNG</h2>
        <p>Xin chào ${order.customerName}, đơn hàng <strong>${order.orderCode}</strong> (${formatOrderAmount(order.totalUsd, order.currency)}) của bạn đã được xác nhận thanh toán thành công.</p>
        <p>Xưởng in L'ARTIQUE tại TP. Hồ Chí Minh đang chuẩn bị bản in giclée và sẽ gửi thông tin giao hàng đến bạn sớm nhất.</p>
      </div>
    `;

    return sendEmail({
      to: order.customerEmail,
      subject: `[L'ARTIQUE] Đơn hàng ${order.orderCode} đã thanh toán`,
      html,
    });
  },

  async sendNewsletterWelcome(email: string): Promise<boolean> {
    const html = `
      <div style="font-family:Georgia,serif;color:#1D1B24;max-width:560px;margin:0 auto;padding:24px;background:#FAF4E8;border:1px solid #D9CEBE;">
        <h2 style="margin:0 0 8px;letter-spacing:0.06em;">L'ARTIQUE — BẢN TIN SƯU TẦM</h2>
        <p>Chào mừng bạn đến với cộng đồng yêu tranh L'ARTIQUE Việt Nam. Chúng tôi sẽ gửi thông báo sớm nhất mỗi khi ra mắt bộ sưu tập và ấn bản giới hạn mới.</p>
      </div>
    `;

    return sendEmail({
      to: email,
      subject: "[L'ARTIQUE] Chào mừng bạn đến với Bản tin sưu tầm",
      html,
    });
  },
};
