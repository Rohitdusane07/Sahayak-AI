import mongoose, { Schema, type Types } from 'mongoose';

export interface IDocumentChunk {
  _id: Types.ObjectId;
  startupId: Types.ObjectId;
  documentId: Types.ObjectId;
  documentName: string;
  chunkIndex: number;
  content: string;
  tokenEstimate: number;
  embedding: number[];
  embeddingModel: string;
  createdAt: Date;
  updatedAt: Date;
}

const documentChunkSchema = new Schema<IDocumentChunk>(
  {
    startupId: { type: Schema.Types.ObjectId, ref: 'Startup', required: true, index: true },
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', required: true, index: true },
    documentName: { type: String, required: true },
    chunkIndex: { type: Number, required: true, min: 0 },
    content: { type: String, required: true },
    tokenEstimate: { type: Number, default: 0 },
    embedding: { type: [Number], required: true },
    embeddingModel: { type: String, required: true },
  },
  { timestamps: true }
);

documentChunkSchema.index({ startupId: 1, documentId: 1, chunkIndex: 1 }, { unique: true });

export const DocumentChunk = mongoose.model<IDocumentChunk>('DocumentChunk', documentChunkSchema);
