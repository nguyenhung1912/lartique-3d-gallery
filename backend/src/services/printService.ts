import {
  ARTWORK_SHEET_CONFIG,
  CATALOG_OPTIONS,
  PRINTS_DATA,
} from '../data/printsData.js';
import { CatalogOptions, PrintItem } from '../types/index.js';
import { NotFoundError } from '../utils/errors.js';

export interface PrintFilterOptions {
  search?: string;
  artist?: string;
  minPrice?: number;
  maxPrice?: number;
}

export class PrintService {
  public getAllPrints(filters?: PrintFilterOptions): PrintItem[] {
    let results = [...PRINTS_DATA];

    if (!filters) {
      return results;
    }

    if (filters.search) {
      const q = filters.search.toLowerCase().trim();
      results = results.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.artist.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q),
      );
    }

    if (filters.artist) {
      const artist = filters.artist.toLowerCase().trim();
      results = results.filter((p) => p.artist.toLowerCase().includes(artist));
    }

    if (filters.minPrice !== undefined) {
      results = results.filter((p) => p.price >= filters.minPrice!);
    }

    if (filters.maxPrice !== undefined) {
      results = results.filter((p) => p.price <= filters.maxPrice!);
    }

    return results;
  }

  public getPrintById(id: number): PrintItem {
    const print = PRINTS_DATA.find((p) => p.id === id);
    if (!print) {
      throw new NotFoundError(`Art print with ID ${id} not found`);
    }
    return print;
  }

  public getCatalogOptions(): CatalogOptions {
    return CATALOG_OPTIONS;
  }

  public getSheetConfig() {
    return ARTWORK_SHEET_CONFIG;
  }
}

export const printService = new PrintService();
