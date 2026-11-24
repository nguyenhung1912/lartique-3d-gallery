import { app } from './app.js';
import { ENV } from './config/env.js';

const server = app.listen(ENV.PORT, ENV.HOST, () => {
  console.log(
    `Server listening on http://${ENV.HOST}:${ENV.PORT} (${ENV.NODE_ENV})`,
  );
  console.log(`Allowed CORS origins: ${ENV.CORS_ORIGINS.join(', ')}`);
  console.log(`Healthcheck: http://localhost:${ENV.PORT}/api/health`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    console.log('Process terminated.');
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received. Shutting down gracefully...');
  server.close(() => {
    console.log('Process terminated.');
  });
});
