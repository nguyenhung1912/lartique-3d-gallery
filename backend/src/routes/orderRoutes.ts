import { Router } from 'express';
import { orderController } from '../controllers/orderController.js';
import { optionalAuth, requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/calculate', orderController.calculateOrder);
router.post('/', optionalAuth, orderController.createOrder);
router.get('/my', requireAuth, orderController.getMyOrders);
router.get('/:orderCode', orderController.getOrderByCode);
router.post('/:orderCode/confirm-payment', orderController.confirmSandboxPayment);

export default router;
