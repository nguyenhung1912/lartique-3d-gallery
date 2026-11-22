import { Router } from 'express';
import { currencyController } from '../controllers/currencyController.js';

const router = Router();

router.get('/', currencyController.getAllCurrencies);
router.get('/:code', currencyController.getCurrencyByCode);

export default router;
