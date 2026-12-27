import mongoose, { Schema, type Types } from 'mongoose';

export type ConversationStatus = 'ACTIVE' | 'RESOLVED' | 'ESCALATED';
export type SentimentLabel = 'Positive' | 'Neutral' | 'Negative' | 'Frustrated' | 'Angry';
export type AnswerSource = 'COMPANY_KNOWLEDGE' | 'GENERAL_AI' | 'HUMAN_SUPPORT';

export interface IConversation {
  _id: Types.ObjectId;
  startupId: Types.ObjectId;
  customerId?: Types.ObjectId | null;
  sessionId: string;
  customerName: string;
  customerEmail?: string;
  title: string;
  channel: 'Website' | 'WhatsApp' | 'Slack' | 'Email' | 'API';
  language: string;
  status: ConversationStatus;
  sentiment: SentimentLabel;
  lastSource?: AnswerSource;
  messageCount: number;
  lastMessagePreview: string;
  handedOffToHuman: boolean;
  assignedAgentId?: Types.ObjectId | null;
  escalationReason?: string;
  awaitingLeadContact: boolean;
  leadId?: Types.ObjectId | null;
  lastMessageAt: Date;
  resolvedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<IConversation>(
  {
    startupId: { type: Schema.Types.ObjectId, ref: 'Startup', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    sessionId: { type: String, required: true, index: true },
    customerName: { type: String, default: 'Website Visitor', trim: true },
    customerEmail: { type: String, default: '', lowercase: true, trim: true },
    title: { type: String, default: 'New conversation', trim: true, maxlength: 160 },
    channel: {
      type: String,
      enum: ['Website', 'WhatsApp', 'Slack', 'Email', 'API'],
      default: 'Website',
    },
    language: { type: String, default: 'English' },
    status: {
      type: String,
      enum: ['ACTIVE', 'RESOLVED', 'ESCALATED'],
      default: 'ACTIVE',
      index: true,
    },
    sentiment: {
      type: String,
      enum: ['Positive', 'Neutral', 'Negative', 'Frustrated', 'Angry'],
      default: 'Neutral',
    },
    lastSource: {
      type: String,
      enum: ['COMPANY_KNOWLEDGE', 'GENERAL_AI', 'HUMAN_SUPPORT'],
    },
    messageCount: { type: Number, default: 0 },
    lastMessagePreview: { type: String, default: '' },
    handedOffToHuman: { type: Boolean, default: false },
    assignedAgentId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    escalationReason: { type: String, default: '' },
    awaitingLeadContact: { type: Boolean, default: false },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead', default: null },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

conversationSchema.index({ startupId: 1, lastMessageAt: -1 });
conversationSchema.index({ startupId: 1, status: 1 });

export const Conversation = mongoose.model<IConversation>('Conversation', conversationSchema);
