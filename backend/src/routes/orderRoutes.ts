import { Router } from 'express';
import { orderController } from '../controllers/orderController.js';

const router = Router();

router.post('/calculate', orderController.calculateOrder);
router.post('/', orderController.createOrder);
router.get('/:orderCode', orderController.getOrderByCode);
router.post('/:orderCode/confirm-payment', orderController.confirmSandboxPayment);

export default router;
