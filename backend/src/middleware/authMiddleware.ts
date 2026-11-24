import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env.js';
import { JwtPayload } from '../types/index.js';
import { UnauthorizedError } from '../utils/errors.js';

export interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  return token || null;
}

export function verifyAccessToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, ENV.JWT_SECRET) as jwt.JwtPayload;
  if (
    !decoded ||
    typeof decoded.userId !== 'string' ||
    typeof decoded.email !== 'string'
  ) {
    throw new UnauthorizedError('Phiên đăng nhập không hợp lệ.');
  }

  return {
    userId: decoded.userId,
    email: decoded.email,
    role: typeof decoded.role === 'string' ? decoded.role : 'CUSTOMER',
  };
}

export function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }

  try {
    req.user = verifyAccessToken(token);
  } catch {
    // Ignore expired/invalid token on optional routes
  }
  next();
}

export function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  const token = extractBearerToken(req);
  if (!token) {
    next(new UnauthorizedError('Vui lòng đăng nhập để sử dụng tính năng này.'));
    return;
  }

  try {
    req.user = verifyAccessToken(token);
    next();
  } catch {
    next(
      new UnauthorizedError(
        'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.',
      ),
    );
  }
}
