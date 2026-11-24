import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { orderService } from '../services/orderService.js';
import { CreateOrderRequest, CurrencyCode } from '../types/index.js';
import { sendSuccess } from '../utils/response.js';

export class OrderController {
  public calculateOrder = async (
    req: AuthenticatedRequest,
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
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const order = await orderService.createOrder(
        req.body as CreateOrderRequest,
        req.user?.userId,
      );
      sendSuccess(res, order, 201, 'Đặt hàng thành công.');
    } catch (error) {
      next(error);
    }
  };

  public getMyOrders = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const orders = await orderService.getOrdersByUser(
        req.user!.userId,
        req.user!.email,
      );
      sendSuccess(res, orders);
    } catch (error) {
      next(error);
    }
  };

  public getOrderByCode = async (
    req: AuthenticatedRequest,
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
    req: AuthenticatedRequest,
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
