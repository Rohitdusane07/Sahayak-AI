import mongoose, { Schema, type Types } from 'mongoose';
import type { SentimentLabel } from './Conversation.js';

export type LeadPriority = 'HOT' | 'WARM' | 'COLD';
export type LeadStatus = 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'WON' | 'LOST';

export interface ILeadActivity {
  action: string;
  note?: string;
  by?: Types.ObjectId | null;
  at: Date;
}

export interface ILead {
  _id: Types.ObjectId;
  startupId: Types.ObjectId;
  conversationId?: Types.ObjectId | null;
  name: string;
  email: string;
  phone: string;
  company: string;
  inquiry: string;
  interestedProduct: string;
  priority: LeadPriority;
  status: LeadStatus;
  sentiment: SentimentLabel;
  source: 'CHATBOT' | 'MANUAL';
  consentGiven: boolean;
  activity: ILeadActivity[];
  createdAt: Date;
  updatedAt: Date;
}

const activitySchema = new Schema<ILeadActivity>(
  {
    action: { type: String, required: true },
    note: { type: String, default: '' },
    by: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const leadSchema = new Schema<ILead>(
  {
    startupId: { type: Schema.Types.ObjectId, ref: 'Startup', required: true, index: true },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', default: null },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    email: { type: String, default: '', lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    company: { type: String, default: '', trim: true },
    inquiry: { type: String, default: '', maxlength: 2000 },
    interestedProduct: { type: String, default: '', trim: true },
    priority: {
      type: String,
      enum: ['HOT', 'WARM', 'COLD'],
      default: 'WARM',
      index: true,
    },
    status: {
      type: String,
      enum: ['NEW', 'CONTACTED', 'QUALIFIED', 'WON', 'LOST'],
      default: 'NEW',
      index: true,
    },
    sentiment: {
      type: String,
      enum: ['Positive', 'Neutral', 'Negative', 'Frustrated', 'Angry'],
      default: 'Neutral',
    },
    source: { type: String, enum: ['CHATBOT', 'MANUAL'], default: 'CHATBOT' },
    consentGiven: { type: Boolean, default: true },
    activity: { type: [activitySchema], default: [] },
  },
  { timestamps: true }
);

leadSchema.index({ startupId: 1, createdAt: -1 });
leadSchema.index({ startupId: 1, email: 1 });

export const Lead = mongoose.model<ILead>('Lead', leadSchema);
