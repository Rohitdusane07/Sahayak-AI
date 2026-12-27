import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/supportController.js';
import { authenticate, authorize, requireStartup } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(authenticate, requireStartup, authorize('STARTUP_ADMIN', 'SUPPORT_AGENT'));

router.get('/', asyncHandler(ctrl.listTickets));
router.post(
  '/',
  validate({
    body: z.object({
      subject: z.string().min(3).max(200),
      reason: z.string().max(1000).optional(),
      priority: z.enum(['URGENT', 'HIGH', 'NORMAL']).optional(),
      customerName: z.string().max(120).optional(),
      customerEmail: z.string().email().optional().or(z.literal('')),
      conversationId: z.string().optional(),
    }),
  }),
  asyncHandler(ctrl.createTicket)
);
router.post('/:id/assign', asyncHandler(ctrl.assignTicket));
router.post(
  '/:id/respond',
  validate({
    body: z.object({
      message: z.string().min(1).max(3000),
      sendToCustomer: z.boolean().optional(),
    }),
  }),
  asyncHandler(ctrl.respondToTicket)
);
router.patch(
  '/:id/status',
  validate({
    body: z.object({
      status: z.enum(['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
      resolutionNote: z.string().max(1000).optional(),
    }),
  }),
  asyncHandler(ctrl.updateTicketStatus)
);

export default router;
