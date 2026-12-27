import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post(
  '/register',
  authRateLimiter,
  validate({
    body: z.object({
      name: z.string().min(2).max(120),
      email: z.string().email(),
      password: z
        .string()
        .min(8, 'Password must be at least 8 characters.')
        .max(128)
        .regex(/[A-Za-z]/, 'Password must include a letter.')
        .regex(/\d/, 'Password must include a number.'),
      companyName: z.string().min(2).max(140),
      industry: z.string().max(100).optional(),
    }),
  }),
  asyncHandler(ctrl.register)
);

router.post(
  '/login',
  authRateLimiter,
  validate({
    body: z.object({
      email: z.string().email(),
      password: z.string().min(1),
    }),
  }),
  asyncHandler(ctrl.login)
);

router.post('/refresh', asyncHandler(ctrl.refresh));
router.post('/logout', asyncHandler(ctrl.logout));
router.get('/me', authenticate, asyncHandler(ctrl.me));

router.post(
  '/change-password',
  authenticate,
  validate({
    body: z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(6).max(128),
    }),
  }),
  asyncHandler(ctrl.changePassword)
);

router.post(
  '/forgot-password',
  authRateLimiter,
  validate({ body: z.object({ email: z.string().email() }) }),
  asyncHandler(ctrl.forgotPassword)
);

router.post(
  '/reset-password',
  authRateLimiter,
  validate({
    body: z.object({
      token: z.string().min(10),
      newPassword: z.string().min(6).max(128),
    }),
  }),
  asyncHandler(ctrl.resetPassword)
);

export default router;
