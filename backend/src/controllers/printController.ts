import { NextFunction, Request, Response } from 'express';
import { printService } from '../services/printService.js';
import { sendSuccess } from '../utils/response.js';

export class PrintController {
  public getAllPrints = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { search, artist, category, minPrice, maxPrice, page, limit } =
        req.query;

      const filters = {
        search: search ? String(search) : undefined,
        artist: artist ? String(artist) : undefined,
        category: category ? String(category) : undefined,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
      };

      const prints = await printService.getAllPrints(filters);
      sendSuccess(res, prints);
    } catch (error) {
      next(error);
    }
  };

  public getPrintById = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = Number(req.params.id);
      const print = await printService.getPrintById(id);
      sendSuccess(res, print);
    } catch (error) {
      next(error);
    }
  };

  public getCatalogOptions = (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    try {
      const options = printService.getCatalogOptions();
      sendSuccess(res, options);
    } catch (error) {
      next(error);
    }
  };

  public getSheetConfig = (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    try {
      const config = printService.getSheetConfig();
      sendSuccess(res, config);
    } catch (error) {
      next(error);
    }
  };
}

export const printController = new PrintController();
