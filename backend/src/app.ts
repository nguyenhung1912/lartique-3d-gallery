import cors from 'cors';
import express, { Express } from 'express';
import { ENV } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';
import { requestLogger } from './middleware/requestLogger.js';
import apiRouter from './routes/index.js';

export function createApp(): Express {
  const app = express();

  // Basic security & CORS
  app.use(
    cors({
      origin: ENV.CORS_ORIGIN,
      credentials: true,
    }),
  );

  // Body parser
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Request logger
  if (ENV.NODE_ENV !== 'test') {
    app.use(requestLogger);
  }

  // API router
  app.use('/api', apiRouter);

  // 404 handler
  app.use(notFoundHandler);

  // Global Error handler
  app.use(errorHandler);

  return app;
}

export const app = createApp();
