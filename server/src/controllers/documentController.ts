import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import type { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { DocumentChunk, DocumentModel } from '../models/index.js';
import {
  deleteDocumentAndChunks,
  processDocumentById,
  serializeDocument,
} from '../services/documentService.js';
import { retrieveRelevantChunks } from '../services/ragService.js';
import { paginationMeta, parsePagination } from '../utils/pagination.js';
import { escapeRegex } from '../utils/slug.js';

export async function listDocuments(req: Request, res: Response) {
  const startupId = req.auth!.startupId!;
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
  const status = req.query.status ? String(req.query.status).toUpperCase() : undefined;
  const search = req.query.search ? String(req.query.search).trim() : '';

  const filter: Record<string, unknown> = { startupId };
  if (status && ['UPLOADED', 'PROCESSING', 'COMPLETED', 'FAILED'].includes(status)) {
    filter.status = status;
  }
  if (search) {
    filter.originalName = { $regex: escapeRegex(search), $options: 'i' };
  }

  const startupObjectId = new mongoose.Types.ObjectId(startupId);
  const [docs, total, allCounts] = await Promise.all([
    DocumentModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    DocumentModel.countDocuments(filter),
    DocumentModel.aggregate([
      { $match: { startupId: startupObjectId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const counts = { total: 0, completed: 0, processing: 0, uploaded: 0, failed: 0 };
  for (const row of allCounts) {
    const k = String(row._id).toLowerCase() as keyof typeof counts;
    if (k in counts) counts[k] = row.count;
    counts.total += row.count;
  }

  return res.json({
    success: true,
    data: {
      items: docs.map(serializeDocument),
      counts,
      pagination: paginationMeta(total, page, limit),
    },
  });
}

export async function getDocumentById(req: Request, res: Response) {
  const doc = await DocumentModel.findOne({ _id: req.params.id, startupId: req.auth!.startupId });
  if (!doc) throw new AppError('Document not found.', 404, 'NOT_FOUND');

  const chunks = await DocumentChunk.find({ startupId: doc.startupId, documentId: doc._id })
    .select('chunkIndex content tokenEstimate embeddingModel')
    .sort({ chunkIndex: 1 })
    .limit(10)
    .lean();

  return res.json({
    success: true,
    data: {
      ...serializeDocument(doc),
      sampleChunks: chunks,
    },
  });
}

export async function uploadDocument(req: Request, res: Response) {
  if (!req.file) {
    throw new AppError('No file uploaded. Attach a file under the "file" field.', 400, 'FILE_REQUIRED');
  }

  const ext = path.extname(req.file.originalname).replace('.', '').toUpperCase() || 'TXT';
  const doc = await DocumentModel.create({
    startupId: req.auth!.startupId,
    uploadedBy: req.auth!.userId,
    filename: req.file.filename,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    extension: ext,
    sizeBytes: req.file.size,
    storagePath: req.file.path,
    status: 'UPLOADED',
  });

  // Process synchronously so callers get immediate indexed status & chunks (fast for typical docs)
  const processed = await processDocumentById(doc._id);
  return res.status(201).json({
    success: true,
    data: serializeDocument(processed ?? doc),
  });
}

export async function replaceDocument(req: Request, res: Response) {
  const existing = await DocumentModel.findOne({ _id: req.params.id, startupId: req.auth!.startupId });
  if (!existing) throw new AppError('Document not found.', 404, 'NOT_FOUND');
  if (!req.file) throw new AppError('Replacement file is required under the "file" field.', 400, 'FILE_REQUIRED');

  const oldPath = existing.storagePath;
  const ext = path.extname(req.file.originalname).replace('.', '').toUpperCase() || 'TXT';

  existing.filename = req.file.filename;
  existing.originalName = req.file.originalname;
  existing.mimeType = req.file.mimetype;
  existing.extension = ext;
  existing.sizeBytes = req.file.size;
  existing.storagePath = req.file.path;
  existing.status = 'UPLOADED';
  existing.errorMessage = '';
  await existing.save();

  // Remove old file from disk
  try {
    if (oldPath && oldPath !== req.file.path && fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
  } catch {
    // non-fatal
  }

  const processed = await processDocumentById(existing._id);
  return res.json({ success: true, data: serializeDocument(processed ?? existing) });
}

export async function reprocessDocument(req: Request, res: Response) {
  const existing = await DocumentModel.findOne({ _id: req.params.id, startupId: req.auth!.startupId });
  if (!existing) throw new AppError('Document not found.', 404, 'NOT_FOUND');
  if (!fs.existsSync(existing.storagePath)) {
    throw new AppError('Original file not found on disk. Please re-upload.', 404, 'FILE_MISSING');
  }
  const processed = await processDocumentById(existing._id);
  return res.json({ success: true, data: serializeDocument(processed ?? existing) });
}

export async function downloadDocument(req: Request, res: Response) {
  const doc = await DocumentModel.findOne({ _id: req.params.id, startupId: req.auth!.startupId });
  if (!doc) throw new AppError('Document not found.', 404, 'NOT_FOUND');
  if (!fs.existsSync(doc.storagePath)) {
    throw new AppError('File not found on disk.', 404, 'FILE_MISSING');
  }
  return res.download(doc.storagePath, doc.originalName);
}

export async function deleteDocument(req: Request, res: Response) {
  const doc = await DocumentModel.findOne({ _id: req.params.id, startupId: req.auth!.startupId });
  if (!doc) throw new AppError('Document not found.', 404, 'NOT_FOUND');
  await deleteDocumentAndChunks(doc);
  return res.json({ success: true, data: { deleted: true, id: doc._id.toString() } });
}

export async function searchKnowledgeBase(req: Request, res: Response) {
  const query = String(req.body.query ?? req.query.q ?? '').trim();
  if (!query) throw new AppError('Search query is required.', 400, 'VALIDATION_ERROR');
  const result = await retrieveRelevantChunks({
    startupId: req.auth!.startupId!,
    query,
    topK: Number(req.body.topK ?? 5),
    threshold: req.body.threshold !== undefined ? Number(req.body.threshold) : 0,
  });
  return res.json({ success: true, data: result });
}
