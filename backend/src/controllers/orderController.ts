import { NextFunction, Request, Response } from 'express';
import { orderService } from '../services/orderService.js';
import { CreateOrderRequest, CurrencyCode } from '../types/index.js';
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

  public createOrder = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const order = await orderService.createOrder(
        req.body as CreateOrderRequest,
      );
      sendSuccess(res, order, 201, 'Đặt hàng thành công.');
    } catch (error) {
      next(error);
    }
  };

  public getOrderByCode = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const order = await orderService.getOrderByCode(
        String(req.params.orderCode),
      );
      sendSuccess(res, order);
    } catch (error) {
      next(error);
    }
  };

  public confirmSandboxPayment = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const order = await orderService.confirmSandboxPayment(
        String(req.params.orderCode),
      );
      sendSuccess(res, order, 200, 'Xác nhận thanh toán thành công.');
    } catch (error) {
      next(error);
    }
  };
}

export const orderController = new OrderController();
