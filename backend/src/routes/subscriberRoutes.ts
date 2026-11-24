import { Router } from 'express';
import { subscriberController } from '../controllers/subscriberController.js';

const router = Router();

router.post('/', subscriberController.subscribe);

export default router;
