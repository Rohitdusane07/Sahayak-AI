import mongoose, { Schema, type Types } from 'mongoose';

export type TicketPriority = 'URGENT' | 'HIGH' | 'NORMAL';
export type TicketStatus = 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

export interface ITicketNote {
  authorId: Types.ObjectId;
  authorName: string;
  body: string;
  sentToCustomer: boolean;
  createdAt: Date;
}

export interface ISupportTicket {
  _id: Types.ObjectId;
  startupId: Types.ObjectId;
  conversationId?: Types.ObjectId | null;
  customerName: string;
  customerEmail: string;
  subject: string;
  reason: string;
  priority: TicketPriority;
  status: TicketStatus;
  assignedAgentId?: Types.ObjectId | null;
  assignedAgentName?: string;
  responses: ITicketNote[];
  firstResponseAt?: Date | null;
  resolvedAt?: Date | null;
  resolutionNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ticketNoteSchema = new Schema<ITicketNote>(
  {
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true },
    body: { type: String, required: true },
    sentToCustomer: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const supportTicketSchema = new Schema<ISupportTicket>(
  {
    startupId: { type: Schema.Types.ObjectId, ref: 'Startup', required: true, index: true },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', default: null, index: true },
    customerName: { type: String, default: 'Website Visitor', trim: true },
    customerEmail: { type: String, default: '', lowercase: true, trim: true },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    reason: { type: String, default: 'Escalated from AI chatbot', maxlength: 1000 },
    priority: {
      type: String,
      enum: ['URGENT', 'HIGH', 'NORMAL'],
      default: 'NORMAL',
      index: true,
    },
    status: {
      type: String,
      enum: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'],
      default: 'OPEN',
      index: true,
    },
    assignedAgentId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    assignedAgentName: { type: String, default: '' },
    responses: { type: [ticketNoteSchema], default: [] },
    firstResponseAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
    resolutionNote: { type: String, default: '' },
  },
  { timestamps: true }
);

supportTicketSchema.index({ startupId: 1, status: 1, createdAt: -1 });

export const SupportTicket = mongoose.model<ISupportTicket>('SupportTicket', supportTicketSchema);
