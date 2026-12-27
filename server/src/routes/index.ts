import { Router } from 'express';
import { isDatabaseConnected } from '../config/db.js';
import { getActiveProviderInfo } from '../services/aiProvider.js';
import authRoutes from './authRoutes.js';
import userRoutes from './userRoutes.js';
import startupRoutes from './startupRoutes.js';
import chatRoutes from './chatRoutes.js';
import knowledgeBaseRoutes from './knowledgeBaseRoutes.js';
import documentRoutes from './documentRoutes.js';
import leadRoutes from './leadRoutes.js';
import conversationRoutes from './conversationRoutes.js';
import supportRoutes from './supportRoutes.js';
import analyticsRoutes from './analyticsRoutes.js';
import settingsRoutes from './settingsRoutes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      service: 'sahayak-ai-api',
      database: isDatabaseConnected() ? 'connected' : 'disconnected',
      ai: getActiveProviderInfo(),
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/startups', startupRoutes);
router.use('/chat', chatRoutes);
router.use('/knowledge-base', knowledgeBaseRoutes);
router.use('/documents', documentRoutes);
router.use('/leads', leadRoutes);
router.use('/conversations', conversationRoutes);
router.use('/support', supportRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/settings', settingsRoutes);

export default router;
