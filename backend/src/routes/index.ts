import { Router } from 'express';
import currencyRoutes from './currencyRoutes.js';
import orderRoutes from './orderRoutes.js';
import printRoutes from './printRoutes.js';

const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'zestwell-backend',
    timestamp: new Date().toISOString(),
  });
});

apiRouter.use('/prints', printRoutes);
apiRouter.use('/currencies', currencyRoutes);
apiRouter.use('/orders', orderRoutes);

export default apiRouter;
