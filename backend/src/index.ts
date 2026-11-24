import { app } from './app.js';
import { ENV } from './config/env.js';
import { disconnectDatabase } from './config/prisma.js';

const server = app.listen(ENV.PORT, ENV.HOST, () => {
  console.log(
    `Server listening on http://${ENV.HOST}:${ENV.PORT} (${ENV.NODE_ENV})`,
  );
  console.log(`Allowed CORS origins: ${ENV.CORS_ORIGINS.join(', ')}`);
  console.log(`Healthcheck: http://localhost:${ENV.PORT}/api/health`);
});

const shutdown = (signal: string) => {
  console.log(`${signal} received. Shutting down gracefully...`);
  server.close(async () => {
    await disconnectDatabase();
    console.log('Process terminated.');
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
