import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/me', requireAuth, authController.me);
router.patch('/me', requireAuth, authController.updateProfile);
router.post('/saved-prints/sync', requireAuth, authController.syncSavedPrints);
router.post(
  '/saved-prints/:printId/toggle',
  requireAuth,
  authController.toggleSavedPrint,
);

export default router;
