import { Router } from 'express';
import { printController } from '../controllers/printController.js';

const router = Router();

router.get('/options', printController.getCatalogOptions);
router.get('/sheet-config', printController.getSheetConfig);
router.get('/:id', printController.getPrintById);
router.get('/', printController.getAllPrints);

export default router;
