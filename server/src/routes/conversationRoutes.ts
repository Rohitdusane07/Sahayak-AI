import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/conversationController.js';
import { authenticate, authorize, requireStartup } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(authenticate, requireStartup, authorize('STARTUP_ADMIN', 'SUPPORT_AGENT'));

router.get('/', asyncHandler(ctrl.listConversations));
router.get('/:id', asyncHandler(ctrl.getConversationById));
router.patch(
  '/:id/status',
  validate({ body: z.object({ status: z.enum(['ACTIVE', 'RESOLVED', 'ESCALATED']) }) }),
  asyncHandler(ctrl.updateConversationStatus)
);
router.delete('/:id', authorize('STARTUP_ADMIN'), asyncHandler(ctrl.deleteConversation));

export default router;
