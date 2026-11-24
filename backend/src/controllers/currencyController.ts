import { NextFunction, Request, Response } from 'express';
import { currencyService } from '../services/currencyService.js';
import { sendSuccess } from '../utils/response.js';

export class CurrencyController {
  public getAllCurrencies = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const currencies = await currencyService.getAllCurrencies();
      sendSuccess(res, currencies);
    } catch (error) {
      next(error);
    }
  };

  public getCurrencyByCode = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { code } = req.params;
      const currency = await currencyService.getCurrency(code);
      sendSuccess(res, currency);
    } catch (error) {
      next(error);
    }
  };
}

export const currencyController = new CurrencyController();
