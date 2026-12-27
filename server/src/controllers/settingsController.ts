import type { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { ChatbotSettings, DocumentChunk, DocumentModel } from '../models/index.js';
import { processDocumentById } from '../services/documentService.js';

export async function getSettings(req: Request, res: Response) {
  let settings = await ChatbotSettings.findOne({ startupId: req.auth!.startupId });
  if (!settings) {
    settings = await ChatbotSettings.create({ startupId: req.auth!.startupId });
  }
  return res.json({ success: true, data: settings });
}

export async function updateSettings(req: Request, res: Response) {
  let settings = await ChatbotSettings.findOne({ startupId: req.auth!.startupId });
  if (!settings) {
    settings = await ChatbotSettings.create({ startupId: req.auth!.startupId });
  }

  const allowed = [
    'assistantName',
    'welcomeMessage',
    'voiceEnabled',
    'voiceName',
    'voiceRate',
    'voiceVolume',
    'defaultLanguage',
    'supportedLanguages',
    'autoTranslate',
    'useAiFallback',
    'autoLeadCapture',
    'smartEscalation',
    'similarityThreshold',
    'businessHours',
    'availabilityStatus',
    'brandColor',
  ] as const;

  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      (settings as unknown as Record<string, unknown>)[field] = req.body[field];
    }
  }
  await settings.save();

  return res.json({ success: true, data: settings });
}

export async function clearIndexedCache(req: Request, res: Response) {
  const startupId = req.auth!.startupId!;
  const docs = await DocumentModel.find({ startupId });
  if (docs.length === 0) {
    throw new AppError('No documents to re-index.', 400, 'NO_DOCUMENTS');
  }
  await DocumentChunk.deleteMany({ startupId });
  let reindexed = 0;
  for (const doc of docs) {
    await processDocumentById(doc._id);
    reindexed += 1;
  }
  return res.json({
    success: true,
    data: { message: `Re-indexed ${reindexed} documents.`, reindexed },
  });
}
