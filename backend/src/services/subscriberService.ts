import { prisma } from '../config/prisma.js';
import { BadRequestError } from '../utils/errors.js';
import { emailService } from './emailService.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface SubscriptionResult {
  email: string;
  alreadySubscribed: boolean;
  subscribedAt: string;
}

export class SubscriberService {
  public async subscribe(rawEmail: string): Promise<SubscriptionResult> {
    const email = (rawEmail || '').trim().toLowerCase();
    if (!email || !EMAIL_REGEX.test(email)) {
      throw new BadRequestError('Vui lòng nhập địa chỉ email hợp lệ.');
    }

    if (!prisma) {
      return {
        email,
        alreadySubscribed: false,
        subscribedAt: new Date().toISOString(),
      };
    }

    const existing = await prisma.subscriber.findUnique({
      where: { email },
    });

    if (existing) {
      return {
        email: existing.email,
        alreadySubscribed: true,
        subscribedAt: existing.createdAt.toISOString(),
      };
    }

    const created = await prisma.subscriber.create({
      data: { email },
    });

    void emailService.sendNewsletterWelcome(created.email);

    return {
      email: created.email,
      alreadySubscribed: false,
      subscribedAt: created.createdAt.toISOString(),
    };
  }
}

export const subscriberService = new SubscriberService();
