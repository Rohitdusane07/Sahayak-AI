import type { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { Conversation, Message, Startup } from '../models/index.js';
import { processChatMessage, serializeMessage } from '../services/chatService.js';
import { DEMO_STARTUP_SLUG } from '../services/seedService.js';
import { getActiveProviderInfo } from '../services/aiProvider.js';

export async function sendAuthenticatedChat(req: Request, res: Response) {
  const { message, conversationId, sessionId, language, channel, customerName, customerEmail } = req.body;
  const result = await processChatMessage({
    startupId: req.auth!.startupId!,
    conversationId,
    sessionId,
    customerId: req.auth!.role === 'CUSTOMER' ? req.auth!.userId : null,
    customerName,
    customerEmail,
    message,
    language,
    channel: channel ?? 'Website',
  });
  return res.json({ success: true, data: result });
}

export async function sendPublicChat(req: Request, res: Response) {
  const { startupSlug, message, conversationId, sessionId, language, customerName, customerEmail } = req.body;
  const slug = (startupSlug || DEMO_STARTUP_SLUG).toLowerCase().trim();
  const startup = await Startup.findOne({ slug, isPublicChatEnabled: true }).lean();
  if (!startup) {
    throw new AppError('Public chatbot is not available for this startup.', 404, 'STARTUP_NOT_FOUND');
  }

  // If conversationId provided on public endpoint, enforce matching sessionId to prevent cross-visitor access
  if (conversationId) {
    const conv = await Conversation.findOne({ _id: conversationId, startupId: startup._id }).lean();
    if (!conv || (sessionId && conv.sessionId !== sessionId)) {
      throw new AppError('Conversation not found for this session.', 404, 'NOT_FOUND');
    }
  }

  const result = await processChatMessage({
    startupId: startup._id,
    conversationId,
    sessionId,
    customerName,
    customerEmail,
    message,
    language,
    channel: 'Website',
  });

  return res.json({ success: true, data: result });
}

export async function getPublicConversationMessages(req: Request, res: Response) {
  const { conversationId } = req.params;
  const sessionId = String(req.query.sessionId ?? '').trim();
  if (!sessionId) {
    throw new AppError('sessionId query parameter is required.', 400, 'VALIDATION_ERROR');
  }
  const conv = await Conversation.findOne({ _id: conversationId, sessionId }).lean();
  if (!conv) {
    throw new AppError('Conversation not found.', 404, 'NOT_FOUND');
  }
  const messages = await Message.find({ conversationId: conv._id, startupId: conv.startupId })
    .sort({ createdAt: 1 })
    .limit(100);
  return res.json({
    success: true,
    data: {
      conversationId: conv._id.toString(),
      messages: messages.map(serializeMessage),
    },
  });
}

export async function getAiStatus(_req: Request, res: Response) {
  return res.json({
    success: true,
    data: getActiveProviderInfo(),
  });
}
