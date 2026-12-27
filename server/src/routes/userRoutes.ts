import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/userController.js';
import { authenticate, authorize, requireStartup } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(authenticate);

router.get('/me', asyncHandler(ctrl.getProfile));
router.patch(
  '/me',
  validate({
    body: z.object({
      name: z.string().min(2).max(120).optional(),
      phone: z.string().max(40).optional(),
    }),
  }),
  asyncHandler(ctrl.updateProfile)
);

router.get('/team', requireStartup, authorize('STARTUP_ADMIN', 'SUPPORT_AGENT'), asyncHandler(ctrl.listTeamMembers));
router.post(
  '/team/invite',
  requireStartup,
  authorize('STARTUP_ADMIN'),
  validate({
    body: z.object({
      name: z.string().min(2).max(120),
      email: z.string().email(),
      password: z.string().min(6).max(128),
    }),
  }),
  asyncHandler(ctrl.inviteSupportAgent)
);
router.delete('/team/:id', requireStartup, authorize('STARTUP_ADMIN'), asyncHandler(ctrl.removeTeamMember));

export default router;
