import { NextFunction, Request, Response } from 'express';
import { currencyService } from '../services/currencyService.js';
import { sendSuccess } from '../utils/response.js';

export class CurrencyController {
  public getAllCurrencies = (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    try {
      const currencies = currencyService.getAllCurrencies();
      sendSuccess(res, currencies);
    } catch (error) {
      next(error);
    }
  };

  public getCurrencyByCode = (
    req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    try {
      const { code } = req.params;
      const currency = currencyService.getCurrency(code);
      sendSuccess(res, currency);
    } catch (error) {
      next(error);
    }
  };
}

export const currencyController = new CurrencyController();
