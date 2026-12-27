import mongoose, { Schema, type Types } from 'mongoose';

export type DocumentStatus = 'UPLOADED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface IDocument {
  _id: Types.ObjectId;
  startupId: Types.ObjectId;
  uploadedBy: Types.ObjectId;
  filename: string;
  originalName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  storagePath: string;
  status: DocumentStatus;
  pageCount: number;
  chunkCount: number;
  excerpt: string;
  embeddingModel: string;
  errorMessage?: string;
  processedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const documentSchema = new Schema<IDocument>(
  {
    startupId: { type: Schema.Types.ObjectId, ref: 'Startup', required: true, index: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    filename: { type: String, required: true },
    originalName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    extension: { type: String, required: true, uppercase: true },
    sizeBytes: { type: Number, required: true, min: 0 },
    storagePath: { type: String, required: true },
    status: {
      type: String,
      enum: ['UPLOADED', 'PROCESSING', 'COMPLETED', 'FAILED'],
      default: 'UPLOADED',
      index: true,
    },
    pageCount: { type: Number, default: 1 },
    chunkCount: { type: Number, default: 0 },
    excerpt: { type: String, default: '' },
    embeddingModel: { type: String, default: '' },
    errorMessage: { type: String, default: '' },
    processedAt: { type: Date },
  },
  { timestamps: true }
);

documentSchema.index({ startupId: 1, createdAt: -1 });
documentSchema.index({ startupId: 1, originalName: 'text' });

export const DocumentModel = mongoose.model<IDocument>('Document', documentSchema);
