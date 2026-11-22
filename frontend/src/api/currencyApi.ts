import { apiClient } from './client.js';
import { CurrencyCode } from '../data/prints.js';

export interface CurrencyItem {
  code: CurrencyCode;
  symbol: string;
  rate: number;
}

export const currencyApi = {
  async getAll(): Promise<CurrencyItem[]> {
    return apiClient<CurrencyItem[]>('/currencies');
  },

  async getByCode(code: string): Promise<CurrencyItem> {
    return apiClient<CurrencyItem>(`/currencies/${code}`);
  },
};
