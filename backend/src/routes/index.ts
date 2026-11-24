import { Router } from 'express';
import { checkDatabaseConnection } from '../config/prisma.js';
import authRoutes from './authRoutes.js';
import currencyRoutes from './currencyRoutes.js';
import orderRoutes from './orderRoutes.js';
import printRoutes from './printRoutes.js';
import subscriberRoutes from './subscriberRoutes.js';

const apiRouter = Router();

apiRouter.get('/health', async (_req, res) => {
  const database = await checkDatabaseConnection();
  res.json({
    status: 'ok',
    service: 'zestwell-backend',
    database,
    timestamp: new Date().toISOString(),
  });
});

apiRouter.use('/auth', authRoutes);
apiRouter.use('/prints', printRoutes);
apiRouter.use('/currencies', currencyRoutes);
apiRouter.use('/orders', orderRoutes);
apiRouter.use('/subscribers', subscriberRoutes);

export default apiRouter;
