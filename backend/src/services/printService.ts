import { prisma } from '../config/prisma.js';
import {
  ARTWORK_SHEET_CONFIG,
  CATALOG_OPTIONS,
  PRINT_CATEGORIES,
  PRINTS_DATA,
} from '../data/printsData.js';
import { CatalogOptions, PrintCategoryId, PrintItem } from '../types/index.js';
import { NotFoundError } from '../utils/errors.js';

export interface PrintFilterOptions {
  search?: string;
  artist?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
}

const VALID_CATEGORY_IDS = new Set<string>(PRINT_CATEGORIES.map((c) => c.id));

function resolveCategory(id: number, raw?: string | null): PrintCategoryId {
  if (raw && VALID_CATEGORY_IDS.has(raw)) {
    return raw as PrintCategoryId;
  }
  return PRINTS_DATA.find((p) => p.id === id)?.category ?? 'trai-cay';
}

export class PrintService {
  public async getAllPrints(filters?: PrintFilterOptions): Promise<PrintItem[]> {
    let results: PrintItem[];

    if (prisma) {
      const dbPrints = await prisma.print.findMany({
        where: { isActive: true },
        orderBy: { id: 'asc' },
      });

      results =
        dbPrints.length > 0
          ? dbPrints.map((p) => ({
              id: p.id,
              title: p.title,
              artist: p.artist,
              year: p.year,
              price: p.price,
              category: resolveCategory(p.id, p.category),
              description: p.description,
              imageUrl: p.imageUrl ?? undefined,
            }))
          : [...PRINTS_DATA];
    } else {
      results = [...PRINTS_DATA];
    }

    if (!filters) {
      return results;
    }

    if (filters.category && filters.category !== 'all') {
      const cat = filters.category.toLowerCase().trim();
      results = results.filter((p) => p.category.toLowerCase() === cat);
    }

    if (filters.search) {
      const q = filters.search.toLowerCase().trim();
      results = results.filter((p) => {
        const catLabel =
          PRINT_CATEGORIES.find((c) => c.id === p.category)?.label.toLowerCase() ?? '';
        return (
          p.title.toLowerCase().includes(q) ||
          p.artist.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          catLabel.includes(q) ||
          String(p.year).includes(q)
        );
      });
    }

    if (filters.artist) {
      const artist = filters.artist.toLowerCase().trim();
      results = results.filter((p) => p.artist.toLowerCase().includes(artist));
    }

    if (filters.minPrice !== undefined && !Number.isNaN(filters.minPrice)) {
      results = results.filter((p) => p.price >= filters.minPrice!);
    }

    if (filters.maxPrice !== undefined && !Number.isNaN(filters.maxPrice)) {
      results = results.filter((p) => p.price <= filters.maxPrice!);
    }

    if (
      filters.page !== undefined &&
      filters.limit !== undefined &&
      !Number.isNaN(filters.page) &&
      !Number.isNaN(filters.limit) &&
      filters.page > 0 &&
      filters.limit > 0
    ) {
      const start = (filters.page - 1) * filters.limit;
      return results.slice(start, start + filters.limit);
    }

    return results;
  }

  public async getPrintById(id: number): Promise<PrintItem> {
    if (prisma) {
      const dbPrint = await prisma.print.findUnique({
        where: { id },
      });
      if (dbPrint && dbPrint.isActive) {
        return {
          id: dbPrint.id,
          title: dbPrint.title,
          artist: dbPrint.artist,
          year: dbPrint.year,
          price: dbPrint.price,
          category: resolveCategory(dbPrint.id, dbPrint.category),
          description: dbPrint.description,
          imageUrl: dbPrint.imageUrl ?? undefined,
        };
      }
    }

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
