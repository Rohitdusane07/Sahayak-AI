import type { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { Conversation, Message } from '../models/index.js';
import { serializeConversation, serializeMessage } from '../services/chatService.js';
import { paginationMeta, parsePagination } from '../utils/pagination.js';
import { escapeRegex } from '../utils/slug.js';

export async function listConversations(req: Request, res: Response) {
  const startupId = req.auth!.startupId!;
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
  const search = String(req.query.search ?? '').trim();
  const status = req.query.status ? String(req.query.status).toUpperCase() : undefined;
  const from = req.query.from ? new Date(String(req.query.from)) : null;
  const to = req.query.to ? new Date(String(req.query.to)) : null;

  const filter: Record<string, unknown> = { startupId };
  if (status && ['ACTIVE', 'RESOLVED', 'ESCALATED'].includes(status)) {
    filter.status = status;
  }
  if (from && !Number.isNaN(from.getTime())) {
    filter.lastMessageAt = { ...(filter.lastMessageAt as object), $gte: from };
  }
  if (to && !Number.isNaN(to.getTime())) {
    filter.lastMessageAt = { ...(filter.lastMessageAt as object), $lte: to };
  }
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ customerName: rx }, { title: rx }, { lastMessagePreview: rx }, { customerEmail: rx }];
  }

  const [items, total, totalAll, escalatedCount] = await Promise.all([
    Conversation.find(filter).sort({ lastMessageAt: -1 }).skip(skip).limit(limit),
    Conversation.countDocuments(filter),
    Conversation.countDocuments({ startupId }),
    Conversation.countDocuments({ startupId, status: 'ESCALATED' }),
  ]);

  const handledByAiPct =
    totalAll > 0 ? Number((((totalAll - escalatedCount) / totalAll) * 100).toFixed(1)) : 100;

  return res.json({
    success: true,
    data: {
      items: items.map(serializeConversation),
      summary: { total: totalAll, escalated: escalatedCount, handledByAiPct },
      pagination: paginationMeta(total, page, limit),
    },
  });
}

export async function getConversationById(req: Request, res: Response) {
  const conv = await Conversation.findOne({ _id: req.params.id, startupId: req.auth!.startupId });
  if (!conv) throw new AppError('Conversation not found.', 404, 'NOT_FOUND');
  const messages = await Message.find({ conversationId: conv._id, startupId: conv.startupId })
    .sort({ createdAt: 1 })
    .limit(200);
  return res.json({
    success: true,
    data: {
      conversation: serializeConversation(conv),
      messages: messages.map(serializeMessage),
    },
  });
}

export async function updateConversationStatus(req: Request, res: Response) {
  const conv = await Conversation.findOne({ _id: req.params.id, startupId: req.auth!.startupId });
  if (!conv) throw new AppError('Conversation not found.', 404, 'NOT_FOUND');

  const { status } = req.body as { status: 'ACTIVE' | 'RESOLVED' | 'ESCALATED' };
  conv.status = status;
  conv.resolvedAt = status === 'RESOLVED' ? new Date() : null;
  if (status === 'RESOLVED') conv.handedOffToHuman = false;
  await conv.save();

  return res.json({ success: true, data: serializeConversation(conv) });
}

export async function deleteConversation(req: Request, res: Response) {
  const conv = await Conversation.findOne({ _id: req.params.id, startupId: req.auth!.startupId });
  if (!conv) throw new AppError('Conversation not found.', 404, 'NOT_FOUND');
  await Message.deleteMany({ conversationId: conv._id, startupId: conv.startupId });
  await Conversation.deleteOne({ _id: conv._id, startupId: conv.startupId });
  return res.json({ success: true, data: { deleted: true, id: req.params.id } });
}
