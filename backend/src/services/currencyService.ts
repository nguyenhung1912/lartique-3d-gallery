import { prisma } from '../config/prisma.js';
import { CURRENCIES_DATA } from '../data/printsData.js';
import { CurrencyCode, CurrencyInfo } from '../types/index.js';
import { BadRequestError } from '../utils/errors.js';

const CURRENCY_ORDER: readonly string[] = ['USD', 'EUR', 'GBP'];

export class CurrencyService {
  public async getAllCurrencies(): Promise<CurrencyInfo[]> {
    if (prisma) {
      const dbCurrencies = await prisma.currency.findMany();
      if (dbCurrencies.length > 0) {
        return dbCurrencies
          .map((c) => ({
            code: c.code as CurrencyCode,
            symbol: c.symbol,
            rate: c.rate,
          }))
          .sort((a, b) => {
            const idxA = CURRENCY_ORDER.indexOf(a.code);
            const idxB = CURRENCY_ORDER.indexOf(b.code);
            return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
          });
      }
    }

    return Object.values(CURRENCIES_DATA);
  }

  public async getCurrency(code: string): Promise<CurrencyInfo> {
    const upperCode = code.toUpperCase() as CurrencyCode;

    if (prisma) {
      const dbCurrency = await prisma.currency.findUnique({
        where: { code: upperCode },
      });
      if (dbCurrency) {
        return {
          code: dbCurrency.code as CurrencyCode,
          symbol: dbCurrency.symbol,
          rate: dbCurrency.rate,
        };
      }
    }

    const currency = CURRENCIES_DATA[upperCode];
    if (!currency) {
      throw new BadRequestError(`Unsupported currency code: ${code}`);
    }
    return currency;
  }

  public async convert(
    amountUsd: number,
    targetCurrency: CurrencyCode,
  ): Promise<number> {
    const currency = await this.getCurrency(targetCurrency);
    return Math.round(amountUsd * currency.rate * 100) / 100;
  }
}

export const currencyService = new CurrencyService();
