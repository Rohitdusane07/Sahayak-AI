import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/settingsController.js';
import { authenticate, authorize, requireStartup } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(authenticate, requireStartup, authorize('STARTUP_ADMIN', 'SUPPORT_AGENT'));

router.get('/', asyncHandler(ctrl.getSettings));
router.patch(
  '/',
  authorize('STARTUP_ADMIN'),
  validate({
    body: z.object({
      assistantName: z.string().min(1).max(80).optional(),
      welcomeMessage: z.string().min(1).max(1000).optional(),
      voiceEnabled: z.boolean().optional(),
      voiceName: z.string().max(160).optional(),
      voiceRate: z.number().min(0.5).max(2).optional(),
      voiceVolume: z.number().min(0).max(1).optional(),
      defaultLanguage: z.string().max(40).optional(),
      supportedLanguages: z.array(z.string().max(40)).min(1).optional(),
      autoTranslate: z.boolean().optional(),
      useAiFallback: z.boolean().optional(),
      autoLeadCapture: z.boolean().optional(),
      smartEscalation: z.boolean().optional(),
      similarityThreshold: z.number().min(0.05).max(0.95).optional(),
      availabilityStatus: z.enum(['ONLINE', 'AWAY', 'OFFLINE']).optional(),
      brandColor: z.string().max(20).optional(),
      businessHours: z
        .object({
          enabled: z.boolean(),
          timezone: z.string().max(60),
          days: z.string().max(60),
          hours: z.string().max(60),
        })
        .optional(),
    }),
  }),
  asyncHandler(ctrl.updateSettings)
);

router.post('/reindex', authorize('STARTUP_ADMIN'), asyncHandler(ctrl.clearIndexedCache));

export default router;
