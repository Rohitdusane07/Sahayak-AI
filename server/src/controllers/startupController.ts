import type { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { ChatbotSettings, Startup, User } from '../models/index.js';
import { toSlug } from '../utils/slug.js';

function serializeStartup(s: {
  _id: { toString(): string };
  name: string;
  slug: string;
  description: string;
  websiteUrl: string;
  contactEmail: string;
  contactPhone: string;
  industry: string;
  businessInfo: string;
  plan: string;
  monthlyConversationLimit: number;
  isPublicChatEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: s._id.toString(),
    name: s.name,
    slug: s.slug,
    description: s.description,
    websiteUrl: s.websiteUrl,
    contactEmail: s.contactEmail,
    contactPhone: s.contactPhone,
    industry: s.industry,
    businessInfo: s.businessInfo,
    plan: s.plan,
    monthlyConversationLimit: s.monthlyConversationLimit,
    isPublicChatEnabled: s.isPublicChatEnabled,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}

export async function getMyStartup(req: Request, res: Response) {
  const startup = await Startup.findById(req.auth!.startupId);
  if (!startup) throw new AppError('Startup not found.', 404, 'NOT_FOUND');
  const settings = await ChatbotSettings.findOne({ startupId: startup._id });
  return res.json({
    success: true,
    data: {
      startup: serializeStartup(startup),
      settings,
    },
  });
}

export async function createStartup(req: Request, res: Response) {
  const user = await User.findById(req.auth!.userId);
  if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');
  if (user.startupId) {
    throw new AppError('User already belongs to a startup workspace.', 409, 'ALREADY_HAS_STARTUP');
  }

  const { name, description, websiteUrl, contactEmail, contactPhone, industry, businessInfo } = req.body;
  const baseSlug = toSlug(name);
  let slug = baseSlug;
  let i = 1;
  while (await Startup.exists({ slug })) {
    i += 1;
    slug = `${baseSlug}-${i}`;
  }

  const startup = await Startup.create({
    name,
    slug,
    description: description ?? '',
    websiteUrl: websiteUrl ?? '',
    contactEmail: contactEmail ?? user.email,
    contactPhone: contactPhone ?? '',
    industry: industry ?? 'SaaS',
    businessInfo: businessInfo ?? '',
    ownerId: user._id,
  });
  user.startupId = startup._id;
  await user.save();
  await ChatbotSettings.create({ startupId: startup._id });

  return res.status(201).json({ success: true, data: serializeStartup(startup) });
}

export async function updateMyStartup(req: Request, res: Response) {
  const startup = await Startup.findById(req.auth!.startupId);
  if (!startup) throw new AppError('Startup not found.', 404, 'NOT_FOUND');

  const allowed = [
    'name',
    'description',
    'websiteUrl',
    'contactEmail',
    'contactPhone',
    'industry',
    'businessInfo',
    'isPublicChatEnabled',
  ] as const;

  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      (startup as unknown as Record<string, unknown>)[field] = req.body[field];
    }
  }
  await startup.save();

  return res.json({ success: true, data: serializeStartup(startup) });
}

export async function getPublicStartupConfig(req: Request, res: Response) {
  const slug = String(req.params.slug ?? '').toLowerCase().trim();
  const startup = await Startup.findOne({ slug, isPublicChatEnabled: true }).lean();
  if (!startup) {
    throw new AppError('Chatbot workspace not found or unavailable.', 404, 'NOT_FOUND');
  }
  const settings = await ChatbotSettings.findOne({ startupId: startup._id }).lean();

  // Only expose safe public chatbot configuration — never private documents or contacts
  return res.json({
    success: true,
    data: {
      startupId: startup._id.toString(),
      name: startup.name,
      slug: startup.slug,
      industry: startup.industry ?? '',
      description: startup.description ?? '',
      websiteUrl: startup.websiteUrl ?? '',
      assistantName: settings?.assistantName ?? 'Sahayak AI',
      welcomeMessage:
        settings?.welcomeMessage ??
        "Hello! I'm Sahayak AI, your smart business assistant. How can I help you today?",
      voiceEnabled: settings?.voiceEnabled ?? true,
      voiceName: settings?.voiceName ?? '',
      voiceRate: settings?.voiceRate ?? 1,
      voiceVolume: settings?.voiceVolume ?? 1,
      defaultLanguage: settings?.defaultLanguage ?? 'English',
      supportedLanguages: settings?.supportedLanguages ?? ['English', 'हिन्दी', 'मराठी'],
      availabilityStatus: settings?.availabilityStatus ?? 'ONLINE',
      brandColor: settings?.brandColor ?? '#3B82F6',
    },
  });
}
