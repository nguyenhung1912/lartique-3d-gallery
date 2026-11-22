import { app } from './app.js';
import { ENV } from './config/env.js';

const server = app.listen(ENV.PORT, () => {
  console.log(`🚀 [Backend] Server running at http://localhost:${ENV.PORT}`);
  console.log(`📡 [Backend] API healthcheck: http://localhost:${ENV.PORT}/api/health`);
  console.log(`🎨 [Backend] Prints endpoint: http://localhost:${ENV.PORT}/api/prints`);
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
