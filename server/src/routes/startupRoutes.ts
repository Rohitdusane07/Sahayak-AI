import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/startupController.js';
import { authenticate, authorize, requireStartup } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// Public safe chatbot config lookup by startup slug
router.get('/public/:slug', asyncHandler(ctrl.getPublicStartupConfig));

router.use(authenticate);

router.get('/me', requireStartup, authorize('STARTUP_ADMIN', 'SUPPORT_AGENT'), asyncHandler(ctrl.getMyStartup));

router.post(
  '/',
  authorize('STARTUP_ADMIN'),
  validate({
    body: z.object({
      name: z.string().min(2).max(140),
      description: z.string().max(1000).optional(),
      websiteUrl: z.string().max(300).optional(),
      contactEmail: z.string().email().optional(),
      contactPhone: z.string().max(40).optional(),
      industry: z.string().max(100).optional(),
      businessInfo: z.string().max(4000).optional(),
    }),
  }),
  asyncHandler(ctrl.createStartup)
);

router.patch(
  '/me',
  requireStartup,
  authorize('STARTUP_ADMIN'),
  validate({
    body: z.object({
      name: z.string().min(2).max(140).optional(),
      description: z.string().max(1000).optional(),
      websiteUrl: z.string().max(300).optional(),
      contactEmail: z.string().email().optional().or(z.literal('')),
      contactPhone: z.string().max(40).optional(),
      industry: z.string().max(100).optional(),
      businessInfo: z.string().max(4000).optional(),
      isPublicChatEnabled: z.boolean().optional(),
    }),
  }),
  asyncHandler(ctrl.updateMyStartup)
);

export default router;
