import { Router } from 'express';
import * as ctrl from '../controllers/analyticsController.js';
import { authenticate, authorize, requireStartup } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(authenticate, requireStartup, authorize('STARTUP_ADMIN', 'SUPPORT_AGENT'));

router.get('/', asyncHandler(ctrl.getAnalytics));
router.get('/overview', asyncHandler(ctrl.getAnalytics));

export default router;
