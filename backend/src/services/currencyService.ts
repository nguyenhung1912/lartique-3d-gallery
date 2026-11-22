import { CURRENCIES_DATA } from '../data/printsData.js';
import { CurrencyCode, CurrencyInfo } from '../types/index.js';
import { BadRequestError } from '../utils/errors.js';

export class CurrencyService {
  public getAllCurrencies(): CurrencyInfo[] {
    return Object.values(CURRENCIES_DATA);
  }

  public getCurrency(code: string): CurrencyInfo {
    const upperCode = code.toUpperCase() as CurrencyCode;
    const currency = CURRENCIES_DATA[upperCode];
    if (!currency) {
      throw new BadRequestError(`Unsupported currency code: ${code}`);
    }
    return currency;
  }

  public convert(amountUsd: number, targetCurrency: CurrencyCode): number {
    const currency = this.getCurrency(targetCurrency);
    return Math.round(amountUsd * currency.rate * 100) / 100;
  }
}

export const currencyService = new CurrencyService();
