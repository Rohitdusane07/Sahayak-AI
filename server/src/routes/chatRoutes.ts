import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/chatController.js';
import { authenticate, authorize, requireStartup } from '../middleware/auth.js';
import { chatRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/status', asyncHandler(ctrl.getAiStatus));

// Public customer widget endpoint (no admin access)
router.post(
  '/public',
  chatRateLimiter,
  validate({
    body: z.object({
      startupSlug: z.string().min(1).max(80).optional(),
      message: z.string().min(1).max(4000),
      conversationId: z.string().optional(),
      sessionId: z.string().max(120).optional(),
      language: z.string().max(40).optional(),
      customerName: z.string().max(120).optional(),
      customerEmail: z.string().email().optional().or(z.literal('')),
    }),
  }),
  asyncHandler(ctrl.sendPublicChat)
);

router.get('/public/:conversationId/messages', asyncHandler(ctrl.getPublicConversationMessages));

// Authenticated workspace chat endpoint
router.post(
  '/',
  authenticate,
  requireStartup,
  authorize('STARTUP_ADMIN', 'SUPPORT_AGENT', 'CUSTOMER'),
  chatRateLimiter,
  validate({
    body: z.object({
      message: z.string().min(1).max(4000),
      conversationId: z.string().optional(),
      sessionId: z.string().max(120).optional(),
      language: z.string().max(40).optional(),
      channel: z.enum(['Website', 'WhatsApp', 'Slack', 'Email', 'API']).optional(),
      customerName: z.string().max(120).optional(),
      customerEmail: z.string().email().optional().or(z.literal('')),
    }),
  }),
  asyncHandler(ctrl.sendAuthenticatedChat)
);

export default router;
