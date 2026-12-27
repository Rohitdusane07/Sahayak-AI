import mongoose, { Schema, type Types } from 'mongoose';
import type { AnswerSource, SentimentLabel } from './Conversation.js';

export interface ISourceRef {
  documentId: Types.ObjectId;
  documentName: string;
  chunkIndex: number;
  score: number;
  excerpt: string;
}

export interface IMessage {
  _id: Types.ObjectId;
  conversationId: Types.ObjectId;
  startupId: Types.ObjectId;
  role: 'user' | 'assistant' | 'agent';
  senderName?: string;
  text: string;
  source?: AnswerSource;
  sourceDocuments: ISourceRef[];
  confidence?: number;
  sentiment?: SentimentLabel;
  sentimentScore?: number;
  language?: string;
  intent?: string;
  isUnanswered?: boolean;
  latencyMs?: number;
  createdAt: Date;
  updatedAt: Date;
}

const sourceRefSchema = new Schema<ISourceRef>(
  {
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', required: true },
    documentName: { type: String, required: true },
    chunkIndex: { type: Number, required: true },
    score: { type: Number, required: true },
    excerpt: { type: String, default: '' },
  },
  { _id: false }
);

const messageSchema = new Schema<IMessage>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    startupId: { type: Schema.Types.ObjectId, ref: 'Startup', required: true, index: true },
    role: { type: String, enum: ['user', 'assistant', 'agent'], required: true },
    senderName: { type: String, default: '' },
    text: { type: String, required: true },
    source: {
      type: String,
      enum: ['COMPANY_KNOWLEDGE', 'GENERAL_AI', 'HUMAN_SUPPORT'],
    },
    sourceDocuments: { type: [sourceRefSchema], default: [] },
    confidence: { type: Number, min: 0, max: 1 },
    sentiment: {
      type: String,
      enum: ['Positive', 'Neutral', 'Negative', 'Frustrated', 'Angry'],
    },
    sentimentScore: { type: Number, min: -1, max: 1 },
    language: { type: String, default: 'English' },
    intent: { type: String, default: '' },
    isUnanswered: { type: Boolean, default: false },
    latencyMs: { type: Number, default: 0 },
  },
  { timestamps: true }
);

messageSchema.index({ startupId: 1, createdAt: -1 });
messageSchema.index({ conversationId: 1, createdAt: 1 });

export const Message = mongoose.model<IMessage>('Message', messageSchema);
