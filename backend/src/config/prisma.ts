import { PrismaClient } from '@prisma/client';
import { ENV } from './env.js';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const isDatabaseConfigured = Boolean(ENV.DATABASE_URL);

export const prisma: PrismaClient | null = isDatabaseConfigured
  ? (globalForPrisma.prisma ??
    new PrismaClient({
      log: ENV.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    }))
  : null;

if (prisma && ENV.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export async function checkDatabaseConnection(): Promise<
  'connected' | 'unconfigured' | 'error'
> {
  if (!prisma) {
    return 'unconfigured';
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    return 'connected';
  } catch (error) {
    console.error('Database health check failed:', error);
    return 'error';
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (prisma) {
    await prisma.$disconnect();
  }
}
