import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/leadController.js';
import { authenticate, authorize, requireStartup } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(authenticate, requireStartup, authorize('STARTUP_ADMIN', 'SUPPORT_AGENT'));

router.get('/', asyncHandler(ctrl.listLeads));
router.get('/:id', asyncHandler(ctrl.getLeadById));

router.post(
  '/',
  validate({
    body: z.object({
      name: z.string().min(1).max(140),
      email: z.string().email().optional().or(z.literal('')),
      phone: z.string().max(40).optional(),
      company: z.string().max(140).optional(),
      inquiry: z.string().max(2000).optional(),
      interestedProduct: z.string().max(140).optional(),
      priority: z.enum(['HOT', 'WARM', 'COLD']).optional(),
      sentiment: z.enum(['Positive', 'Neutral', 'Negative', 'Frustrated', 'Angry']).optional(),
    }),
  }),
  asyncHandler(ctrl.createLead)
);

router.patch(
  '/:id',
  validate({
    body: z.object({
      name: z.string().min(1).max(140).optional(),
      email: z.string().email().optional().or(z.literal('')),
      phone: z.string().max(40).optional(),
      company: z.string().max(140).optional(),
      inquiry: z.string().max(2000).optional(),
      interestedProduct: z.string().max(140).optional(),
      priority: z.enum(['HOT', 'WARM', 'COLD']).optional(),
      status: z.enum(['NEW', 'CONTACTED', 'QUALIFIED', 'WON', 'LOST']).optional(),
      note: z.string().max(500).optional(),
    }),
  }),
  asyncHandler(ctrl.updateLead)
);

router.delete('/:id', authorize('STARTUP_ADMIN'), asyncHandler(ctrl.deleteLead));

export default router;
