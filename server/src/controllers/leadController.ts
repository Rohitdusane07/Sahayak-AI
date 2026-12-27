import mongoose from 'mongoose';
import type { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { Lead, type ILead } from '../models/index.js';
import { classifyLeadPriority } from '../services/leadService.js';
import { paginationMeta, parsePagination } from '../utils/pagination.js';
import { escapeRegex } from '../utils/slug.js';

function serializeLead(l: ILead) {
  return {
    id: l._id.toString(),
    startupId: l.startupId.toString(),
    conversationId: l.conversationId ? l.conversationId.toString() : null,
    name: l.name,
    email: l.email,
    phone: l.phone,
    company: l.company,
    inquiry: l.inquiry,
    interestedProduct: l.interestedProduct,
    priority: l.priority,
    status: l.status,
    sentiment: l.sentiment,
    source: l.source,
    consentGiven: l.consentGiven,
    activity: l.activity,
    createdAt: l.createdAt,
    updatedAt: l.updatedAt,
  };
}

export async function listLeads(req: Request, res: Response) {
  const startupId = req.auth!.startupId!;
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
  const search = String(req.query.search ?? '').trim();
  const status = req.query.status ? String(req.query.status).toUpperCase() : undefined;
  const priority = req.query.priority ? String(req.query.priority).toUpperCase() : undefined;

  const filter: Record<string, unknown> = { startupId };
  if (status && ['NEW', 'CONTACTED', 'QUALIFIED', 'WON', 'LOST'].includes(status)) {
    filter.status = status;
  }
  if (priority && ['HOT', 'WARM', 'COLD'].includes(priority)) {
    filter.priority = priority;
  }
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: rx }, { email: rx }, { company: rx }, { inquiry: rx }];
  }

  const startupObjId = new mongoose.Types.ObjectId(startupId);
  const [leads, total, priorityCounts] = await Promise.all([
    Lead.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Lead.countDocuments(filter),
    Lead.aggregate([
      { $match: { startupId: startupObjId } },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]),
  ]);

  const summary = { HOT: 0, WARM: 0, COLD: 0, total: 0 };
  for (const row of priorityCounts) {
    if (row._id in summary) summary[row._id as 'HOT' | 'WARM' | 'COLD'] = row.count;
    summary.total += row.count;
  }

  return res.json({
    success: true,
    data: {
      items: leads.map(serializeLead),
      summary,
      pagination: paginationMeta(total, page, limit),
    },
  });
}

export async function getLeadById(req: Request, res: Response) {
  const lead = await Lead.findOne({ _id: req.params.id, startupId: req.auth!.startupId });
  if (!lead) throw new AppError('Lead not found.', 404, 'NOT_FOUND');
  return res.json({ success: true, data: serializeLead(lead) });
}

export async function createLead(req: Request, res: Response) {
  const { name, email, phone, company, inquiry, interestedProduct, priority, sentiment } = req.body;
  const computedSentiment = sentiment ?? 'Neutral';
  const computedPriority = priority ?? classifyLeadPriority(inquiry ?? '', computedSentiment);

  const lead = await Lead.create({
    startupId: req.auth!.startupId,
    name,
    email: email ?? '',
    phone: phone ?? '',
    company: company ?? '',
    inquiry: inquiry ?? '',
    interestedProduct: interestedProduct ?? '',
    priority: computedPriority,
    status: 'NEW',
    sentiment: computedSentiment,
    source: 'MANUAL',
    consentGiven: true,
    activity: [
      {
        action: 'Lead created manually',
        by: new mongoose.Types.ObjectId(req.auth!.userId),
        at: new Date(),
      },
    ],
  });

  return res.status(201).json({ success: true, data: serializeLead(lead) });
}

export async function updateLead(req: Request, res: Response) {
  const lead = await Lead.findOne({ _id: req.params.id, startupId: req.auth!.startupId });
  if (!lead) throw new AppError('Lead not found.', 404, 'NOT_FOUND');

  const changes: string[] = [];
  const fields = ['name', 'email', 'phone', 'company', 'inquiry', 'interestedProduct', 'priority', 'status'] as const;
  for (const field of fields) {
    if (req.body[field] !== undefined && req.body[field] !== (lead as unknown as Record<string, unknown>)[field]) {
      changes.push(`${field}: ${String((lead as unknown as Record<string, unknown>)[field])} → ${String(req.body[field])}`);
      (lead as unknown as Record<string, unknown>)[field] = req.body[field];
    }
  }

  if (req.body.note || changes.length > 0) {
    lead.activity.push({
      action: req.body.note || 'Lead updated',
      note: changes.join(', '),
      by: new mongoose.Types.ObjectId(req.auth!.userId),
      at: new Date(),
    });
  }

  await lead.save();
  return res.json({ success: true, data: serializeLead(lead) });
}

export async function deleteLead(req: Request, res: Response) {
  const deleted = await Lead.findOneAndDelete({ _id: req.params.id, startupId: req.auth!.startupId });
  if (!deleted) throw new AppError('Lead not found.', 404, 'NOT_FOUND');
  return res.json({ success: true, data: { deleted: true, id: req.params.id } });
}
