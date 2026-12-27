import fs from 'node:fs';
import path from 'node:path';
import mammoth from 'mammoth';
import type { Types } from 'mongoose';
import { extractText } from 'unpdf';
import { env } from '../config/env.js';
import { DocumentChunk, DocumentModel, type IDocument } from '../models/index.js';
import { logger } from '../utils/logger.js';
import { generateEmbedding } from './embeddingService.js';

export async function extractTextFromFile(filePath: string, extension: string): Promise<{ text: string; pages: number }> {
  const ext = extension.toLowerCase().replace(/^\./, '');

  if (ext === 'pdf') {
    const buffer = fs.readFileSync(filePath);
    const { text, totalPages } = await extractText(new Uint8Array(buffer), { mergePages: true });
    return { text: text ?? '', pages: Math.max(1, totalPages ?? 1) };
  }

  if (ext === 'docx' || ext === 'doc') {
    const result = await mammoth.extractRawText({ path: filePath });
    const text = result.value ?? '';
    const pages = Math.max(1, Math.ceil(text.length / 2400));
    return { text, pages };
  }

  // TXT, MD, CSV
  const text = fs.readFileSync(filePath, 'utf8');
  const pages = Math.max(1, Math.ceil(text.length / 2400));
  return { text, pages };
}

export function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[ ]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

function snapToWordEnd(text: string, idx: number): number {
  if (idx >= text.length) return text.length;
  // Prefer snapping backward to a newline or sentence break near the end
  const windowStart = Math.max(0, idx - 120);
  const snippet = text.slice(windowStart, idx);
  const nl = snippet.lastIndexOf('\n');
  if (nl > 20) return windowStart + nl;
  const sp = snippet.lastIndexOf(' ');
  if (sp > 20) return windowStart + sp;
  return idx;
}

function snapToWordStart(text: string, idx: number): number {
  if (idx <= 0) return 0;
  const prev = text.lastIndexOf(' ', idx);
  const prevNl = text.lastIndexOf('\n', idx);
  const cut = Math.max(prev, prevNl);
  return cut >= 0 && idx - cut < 60 ? cut + 1 : idx;
}

export function chunkText(text: string, chunkSize = env.ragChunkSize, overlap = env.ragChunkOverlap): string[] {
  const cleaned = cleanExtractedText(text);
  if (!cleaned) return [];
  if (cleaned.length <= chunkSize) return [cleaned];

  const paragraphs = cleaned.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    if (para.length > chunkSize) {
      if (current) {
        chunks.push(current.trim());
        current = '';
      }
      // Split large paragraph cleanly on line / word boundaries
      let start = 0;
      while (start < para.length) {
        const rawEnd = Math.min(start + chunkSize, para.length);
        const end = rawEnd < para.length ? snapToWordEnd(para, rawEnd) : rawEnd;
        const slice = para.slice(start, end).trim();
        if (slice) chunks.push(slice);
        if (end >= para.length) break;
        const rawNext = Math.max(end - overlap, start + 1);
        start = snapToWordStart(para, rawNext);
        if (start <= end - chunkSize + 1) start = end;
      }
      continue;
    }

    if ((current + '\n\n' + para).length <= chunkSize) {
      current = current ? `${current}\n\n${para}` : para;
    } else {
      if (current) chunks.push(current.trim());
      const tail = overlap > 0 && current.length > overlap
        ? current.slice(snapToWordStart(current, current.length - overlap)).trim()
        : '';
      current = tail ? `${tail}\n\n${para}` : para;
    }
  }

  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

export async function indexTextIntoChunks(options: {
  startupId: Types.ObjectId | string;
  documentId: Types.ObjectId | string;
  documentName: string;
  rawText: string;
}): Promise<{ chunkCount: number; excerpt: string; embeddingModel: string }> {
  const cleaned = cleanExtractedText(options.rawText);
  if (!cleaned) {
    throw new Error('No readable text content found in the document.');
  }

  const chunks = chunkText(cleaned);
  await DocumentChunk.deleteMany({ startupId: options.startupId, documentId: options.documentId });

  let embeddingModel = 'local-semantic-v1';
  const records = [];
  for (let i = 0; i < chunks.length; i++) {
    const content = chunks[i];
    const { vector, model } = await generateEmbedding(content, 'RETRIEVAL_DOCUMENT');
    embeddingModel = model;
    records.push({
      startupId: options.startupId,
      documentId: options.documentId,
      documentName: options.documentName,
      chunkIndex: i,
      content,
      tokenEstimate: Math.max(1, Math.round(content.length / 4)),
      embedding: vector,
      embeddingModel: model,
    });
  }

  if (records.length > 0) {
    await DocumentChunk.insertMany(records);
  }

  return {
    chunkCount: records.length,
    excerpt: cleaned.slice(0, 320),
    embeddingModel,
  };
}

export async function processDocumentById(documentId: Types.ObjectId | string): Promise<IDocument | null> {
  const doc = await DocumentModel.findById(documentId);
  if (!doc) return null;

  doc.status = 'PROCESSING';
  doc.errorMessage = '';
  await doc.save();

  try {
    const { text, pages } = await extractTextFromFile(doc.storagePath, doc.extension);
    const indexed = await indexTextIntoChunks({
      startupId: doc.startupId,
      documentId: doc._id,
      documentName: doc.originalName,
      rawText: text,
    });

    doc.status = 'COMPLETED';
    doc.pageCount = pages;
    doc.chunkCount = indexed.chunkCount;
    doc.excerpt = indexed.excerpt;
    doc.embeddingModel = indexed.embeddingModel;
    doc.processedAt = new Date();
    await doc.save();
    logger.info(`Indexed document "${doc.originalName}" (${indexed.chunkCount} chunks, ${indexed.embeddingModel})`);
    return doc;
  } catch (err) {
    doc.status = 'FAILED';
    doc.errorMessage = (err as Error).message || 'Failed to extract or index document.';
    await doc.save();
    logger.error(`Failed processing document "${doc.originalName}"`, doc.errorMessage);
    return doc;
  }
}

export async function deleteDocumentAndChunks(doc: IDocument): Promise<void> {
  await DocumentChunk.deleteMany({ startupId: doc.startupId, documentId: doc._id });
  await DocumentModel.deleteOne({ _id: doc._id, startupId: doc.startupId });
  try {
    if (doc.storagePath && fs.existsSync(doc.storagePath)) {
      fs.unlinkSync(doc.storagePath);
    }
  } catch (err) {
    logger.warn(`Could not delete file at ${path.basename(doc.storagePath)}`, (err as Error).message);
  }
}

export function serializeDocument(doc: IDocument) {
  return {
    id: doc._id.toString(),
    startupId: doc.startupId.toString(),
    name: doc.originalName,
    type: doc.extension,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    size: formatFileSize(doc.sizeBytes),
    status: doc.status,
    pages: doc.pageCount,
    chunks: doc.chunkCount,
    excerpt: doc.excerpt,
    embeddingModel: doc.embeddingModel,
    errorMessage: doc.errorMessage ?? '',
    processedAt: doc.processedAt ?? null,
    uploadedAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
