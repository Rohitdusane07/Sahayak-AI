import mongoose from 'mongoose';
import type { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { Conversation, Message, SupportTicket, User, type ISupportTicket } from '../models/index.js';
import { paginationMeta, parsePagination } from '../utils/pagination.js';

function serializeTicket(t: ISupportTicket) {
  return {
    id: t._id.toString(),
    startupId: t.startupId.toString(),
    conversationId: t.conversationId ? t.conversationId.toString() : null,
    customerName: t.customerName,
    customerEmail: t.customerEmail,
    subject: t.subject,
    reason: t.reason,
    priority: t.priority,
    status: t.status,
    assignedAgentId: t.assignedAgentId ? t.assignedAgentId.toString() : null,
    assignedAgentName: t.assignedAgentName ?? '',
    responses: t.responses,
    firstResponseAt: t.firstResponseAt ?? null,
    resolvedAt: t.resolvedAt ?? null,
    resolutionNote: t.resolutionNote ?? '',
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

export async function listTickets(req: Request, res: Response) {
  const startupId = req.auth!.startupId!;
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
  const group = String(req.query.group ?? '').toLowerCase(); // open | resolved
  const status = req.query.status ? String(req.query.status).toUpperCase() : undefined;

  const filter: Record<string, unknown> = { startupId };
  if (group === 'open') filter.status = { $in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] };
  else if (group === 'resolved') filter.status = { $in: ['RESOLVED', 'CLOSED'] };
  else if (status && ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(status)) {
    filter.status = status;
  }

  const [tickets, total, allTickets] = await Promise.all([
    SupportTicket.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    SupportTicket.countDocuments(filter),
    SupportTicket.find({ startupId }).select('status createdAt firstResponseAt').lean(),
  ]);

  const waiting = allTickets.filter((t) => t.status === 'OPEN').length;
  const inProgress = allTickets.filter((t) => t.status === 'ASSIGNED' || t.status === 'IN_PROGRESS').length;
  const resolved = allTickets.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length;

  const responded = allTickets.filter((t) => t.firstResponseAt);
  const avgFirstResponseMin = responded.length
    ? Math.round(
        responded.reduce((sum, t) => sum + (new Date(t.firstResponseAt!).getTime() - new Date(t.createdAt).getTime()) / 60_000, 0) /
          responded.length
      )
    : 0;

  return res.json({
    success: true,
    data: {
      items: tickets.map(serializeTicket),
      summary: { waiting, inProgress, resolved, open: waiting + inProgress, avgFirstResponseMin },
      pagination: paginationMeta(total, page, limit),
    },
  });
}

export async function createTicket(req: Request, res: Response) {
  const { subject, reason, priority, customerName, customerEmail, conversationId } = req.body;

  if (conversationId) {
    const conv = await Conversation.findOne({ _id: conversationId, startupId: req.auth!.startupId });
    if (!conv) throw new AppError('Conversation not found.', 404, 'NOT_FOUND');
    conv.status = 'ESCALATED';
    conv.handedOffToHuman = true;
    conv.escalationReason = reason || subject;
    await conv.save();
  }

  const ticket = await SupportTicket.create({
    startupId: req.auth!.startupId,
    conversationId: conversationId ?? null,
    customerName: customerName ?? 'Website Visitor',
    customerEmail: customerEmail ?? '',
    subject,
    reason: reason ?? 'Manually escalated by team',
    priority: priority ?? 'NORMAL',
    status: 'OPEN',
  });

  return res.status(201).json({ success: true, data: serializeTicket(ticket) });
}

export async function assignTicket(req: Request, res: Response) {
  const ticket = await SupportTicket.findOne({ _id: req.params.id, startupId: req.auth!.startupId });
  if (!ticket) throw new AppError('Support ticket not found.', 404, 'NOT_FOUND');

  const targetAgentId = req.body.agentId || req.auth!.userId;
  const agent = await User.findOne({ _id: targetAgentId, startupId: req.auth!.startupId });
  if (!agent) throw new AppError('Agent not found in this startup.', 404, 'NOT_FOUND');

  ticket.assignedAgentId = agent._id;
  ticket.assignedAgentName = agent.name;
  ticket.status = 'IN_PROGRESS';
  if (!ticket.firstResponseAt) ticket.firstResponseAt = new Date();
  await ticket.save();

  if (ticket.conversationId) {
    await Conversation.updateOne(
      { _id: ticket.conversationId, startupId: ticket.startupId },
      { status: 'ESCALATED', handedOffToHuman: true, assignedAgentId: agent._id }
    );
  }

  return res.json({ success: true, data: serializeTicket(ticket) });
}

export async function respondToTicket(req: Request, res: Response) {
  const ticket = await SupportTicket.findOne({ _id: req.params.id, startupId: req.auth!.startupId });
  if (!ticket) throw new AppError('Support ticket not found.', 404, 'NOT_FOUND');

  const { message, sendToCustomer = true } = req.body as { message: string; sendToCustomer?: boolean };
  const agent = await User.findById(req.auth!.userId).select('name').lean();

  ticket.responses.push({
    authorId: new mongoose.Types.ObjectId(req.auth!.userId),
    authorName: agent?.name ?? 'Support Agent',
    body: message,
    sentToCustomer: sendToCustomer,
    createdAt: new Date(),
  });
  if (!ticket.firstResponseAt) ticket.firstResponseAt = new Date();
  if (ticket.status === 'OPEN' || ticket.status === 'ASSIGNED') {
    ticket.status = 'IN_PROGRESS';
    ticket.assignedAgentId = new mongoose.Types.ObjectId(req.auth!.userId);
    ticket.assignedAgentName = agent?.name ?? 'Support Agent';
  }
  await ticket.save();

  if (sendToCustomer && ticket.conversationId) {
    await Message.create({
      conversationId: ticket.conversationId,
      startupId: ticket.startupId,
      role: 'agent',
      senderName: agent?.name ?? 'Support Agent',
      text: message,
      source: 'HUMAN_SUPPORT',
      confidence: 1,
    });
    await Conversation.updateOne(
      { _id: ticket.conversationId, startupId: ticket.startupId },
      {
        $inc: { messageCount: 1 },
        lastSource: 'HUMAN_SUPPORT',
        lastMessagePreview: message.slice(0, 120),
        lastMessageAt: new Date(),
        handedOffToHuman: true,
      }
    );
  }

  return res.json({ success: true, data: serializeTicket(ticket) });
}

export async function updateTicketStatus(req: Request, res: Response) {
  const ticket = await SupportTicket.findOne({ _id: req.params.id, startupId: req.auth!.startupId });
  if (!ticket) throw new AppError('Support ticket not found.', 404, 'NOT_FOUND');

  const { status, resolutionNote } = req.body as {
    status: 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
    resolutionNote?: string;
  };
  ticket.status = status;
  if (resolutionNote !== undefined) ticket.resolutionNote = resolutionNote;
  if (status === 'RESOLVED' || status === 'CLOSED') {
    ticket.resolvedAt = new Date();
    if (ticket.conversationId) {
      await Conversation.updateOne(
        { _id: ticket.conversationId, startupId: ticket.startupId },
        { status: 'RESOLVED', handedOffToHuman: false, resolvedAt: new Date() }
      );
    }
  }
  await ticket.save();

  return res.json({ success: true, data: serializeTicket(ticket) });
}
