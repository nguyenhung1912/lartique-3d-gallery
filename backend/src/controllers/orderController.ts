import { NextFunction, Request, Response } from 'express';
import { orderService } from '../services/orderService.js';
import { CurrencyCode } from '../types/index.js';
import { sendSuccess } from '../utils/response.js';

export class OrderController {
  public calculateOrder = (
    req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    try {
      const { items, currency } = req.body;
      const result = orderService.calculateOrder(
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
