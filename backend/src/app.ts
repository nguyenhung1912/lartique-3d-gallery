import cors from 'cors';
import express, { Express } from 'express';
import { ENV } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';
import { requestLogger } from './middleware/requestLogger.js';
import apiRouter from './routes/index.js';
import { isOriginAllowed } from './utils/cors.js';

export function createApp(): Express {
  const app = express();

  // Trust Render / reverse proxy headers (HTTPS, client IP, secure cookies)
  app.set('trust proxy', 1);

  // Safe CORS configuration compatible with credentials: true across Vercel -> Render
  app.use(
    cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin, ENV.CORS_ORIGINS)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    }),
  );

  // Body parser
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Request logger
  if (ENV.NODE_ENV !== 'test') {
    app.use(requestLogger);
  }

  // Root status endpoint for Render URL checks
  app.get('/', (_req, res) => {
    res.json({
      service: 'zestwell-backend',
      status: 'ok',
      health: '/api/health',
      timestamp: new Date().toISOString(),
    });
  });

  // API router
  app.use('/api', apiRouter);

  // 404 handler
  app.use(notFoundHandler);

  // Global Error handler
  app.use(errorHandler);

  return app;
}

export const app = createApp();
