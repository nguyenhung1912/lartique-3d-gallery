import dotenv from 'dotenv';
import path from 'path';
import { parseAllowedOrigins } from '../utils/cors.js';

// Load backend/.env first, then fall back to monorepo root .env without overriding existing vars
dotenv.config({
  path: path.resolve(import.meta.dirname, '../../.env'),
  quiet: true,
});
dotenv.config({
  path: path.resolve(import.meta.dirname, '../../../.env'),
  quiet: true,
});

const rawCorsOrigin = process.env.CORS_ORIGIN;

export const ENV = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  HOST: process.env.HOST || '0.0.0.0',
  PORT: Number(process.env.PORT) || 5000,
  CORS_ORIGIN: rawCorsOrigin || 'http://localhost:3000,http://127.0.0.1:3000',
  CORS_ORIGINS: parseAllowedOrigins(rawCorsOrigin),
  DATABASE_URL: process.env.DATABASE_URL || '',
  DIRECT_URL: process.env.DIRECT_URL || '',
  JWT_SECRET:
    process.env.JWT_SECRET || 'zestwell-dev-jwt-secret-change-in-production',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  RESEND_API_KEY: process.env.RESEND_API_KEY || '',
  EMAIL_FROM:
    process.env.EMAIL_FROM || "L'ARTIQUE Studio <onboarding@resend.dev>",
} as const;
