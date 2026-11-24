import { NextFunction, Request, Response } from 'express';
import { orderService } from '../services/orderService.js';
import { CurrencyCode } from '../types/index.js';
import { sendSuccess } from '../utils/response.js';

export class OrderController {
  public calculateOrder = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { items, currency } = req.body;
      const result = await orderService.calculateOrder(
        items,
        (currency as CurrencyCode) || 'USD',
      );
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  };
}

export const orderController = new OrderController();
