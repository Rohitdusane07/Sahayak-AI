import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.md', '.csv']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/x-pdf',
  'application/acrobat',
  'application/vnd.pdf',
  'text/pdf',
  'text/x-pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/csv',
  'application/octet-stream',
]);

export function ensureUploadDir(startupId?: string): string {
  const dir = startupId ? path.join(env.uploadDir, startupId) : env.uploadDir;
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    try {
      const startupId = req.auth?.startupId ?? 'shared';
      cb(null, ensureUploadDir(startupId));
    } catch (err) {
      cb(err as Error, env.uploadDir);
    }
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, safeName);
  },
});

export const uploadDocumentMiddleware = multer({
  storage,
  limits: {
    fileSize: env.maxFileSizeBytes,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return cb(new AppError(`Unsupported file type "${ext}". Allowed: PDF, DOCX, TXT, MD, CSV.`, 400, 'INVALID_FILE_TYPE'));
    }
    const mime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mime)) {
      return cb(new AppError(`Unsupported MIME type "${file.mimetype}".`, 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
});
