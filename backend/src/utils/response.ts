import { Response } from 'express';
import { ApiResponse } from '../types/index.js';

export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
  message?: string,
): Response {
  const responsePayload: ApiResponse<T> = {
    success: true,
    data,
    statusCode,
    ...(message ? { message } : {}),
    timestamp: new Date().toISOString(),
  };
  return res.status(statusCode).json(responsePayload);
}

export function sendError(
  res: Response,
  message: string,
  statusCode = 500,
): Response {
  const responsePayload: ApiResponse = {
    success: false,
    message,
    statusCode,
    timestamp: new Date().toISOString(),
  };
  return res.status(statusCode).json(responsePayload);
}
