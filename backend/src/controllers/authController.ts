import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { authService } from '../services/authService.js';
import {
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
} from '../types/index.js';
import { sendSuccess } from '../utils/response.js';

export class AuthController {
  public register = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await authService.register(req.body as RegisterRequest);
      sendSuccess(res, result, 201, 'Đăng ký tài khoản thành công.');
    } catch (error) {
      next(error);
    }
  };

  public login = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await authService.login(req.body as LoginRequest);
      sendSuccess(res, result, 200, 'Đăng nhập thành công.');
    } catch (error) {
      next(error);
    }
  };

  public me = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const profile = await authService.getProfile(req.user!.userId);
      sendSuccess(res, profile);
    } catch (error) {
      next(error);
    }
  };

  public updateProfile = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const profile = await authService.updateProfile(
        req.user!.userId,
        req.body as UpdateProfileRequest,
      );
      sendSuccess(res, profile, 200, 'Cập nhật hồ sơ thành công.');
    } catch (error) {
      next(error);
    }
  };

  public toggleSavedPrint = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const printId = Number(req.params.printId);
      const result = await authService.toggleSavedPrint(
        req.user!.userId,
        printId,
      );
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  };

  public syncSavedPrints = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { printIds } = req.body as { printIds?: number[] };
      const savedPrintIds = await authService.syncSavedPrints(
        req.user!.userId,
        printIds ?? [],
      );
      sendSuccess(res, { savedPrintIds });
    } catch (error) {
      next(error);
    }
  };
}

export const authController = new AuthController();
