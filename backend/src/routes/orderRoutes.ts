import { Router } from 'express';
import { orderController } from '../controllers/orderController.js';

const router = Router();

router.post('/calculate', orderController.calculateOrder);

export default router;
