import { NextFunction, Request, Response } from 'express';
import { subscriberService } from '../services/subscriberService.js';
import { sendSuccess } from '../utils/response.js';

export class SubscriberController {
  public subscribe = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { email } = req.body as { email?: string };
      const result = await subscriberService.subscribe(email ?? '');
      sendSuccess(
        res,
        result,
        result.alreadySubscribed ? 200 : 201,
        result.alreadySubscribed
          ? 'Email đã có trong danh sách bản tin.'
          : 'Đăng ký bản tin thành công.',
      );
    } catch (error) {
      next(error);
    }
  };
}

export const subscriberController = new SubscriberController();
