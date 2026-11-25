import { apiClient } from './client.js';
import { PrintItem } from '../data/prints.js';

export interface PrintFilters {
  search?: string;
  artist?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
}

export interface CatalogOptionsResponse {
  paperOptions: readonly string[];
  sizeOptions: readonly string[];
  signatureOptions: readonly string[];
  frameOptions: readonly {
    id: string;
    label: string;
    borderColor: string | null;
    borderWidthW: number;
    extraPrice: number;
  }[];
  accordions: readonly {
    id: string;
    title: string;
    body: string;
  }[];
}

export const printApi = {
  async getAll(filters?: PrintFilters): Promise<PrintItem[]> {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.artist) params.append('artist', filters.artist);
    if (filters?.category) params.append('category', filters.category);
    if (filters?.minPrice !== undefined)
      params.append('minPrice', String(filters.minPrice));
    if (filters?.maxPrice !== undefined)
      params.append('maxPrice', String(filters.maxPrice));

    const qs = params.toString();
    const endpoint = `/prints${qs ? `?${qs}` : ''}`;
    return apiClient<PrintItem[]>(endpoint);
  },

  async getById(id: number): Promise<PrintItem> {
    return apiClient<PrintItem>(`/prints/${id}`);
  },

  async getOptions(): Promise<CatalogOptionsResponse> {
    return apiClient<CatalogOptionsResponse>('/prints/options');
  },
};
