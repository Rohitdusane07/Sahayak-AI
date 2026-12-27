import mongoose, { Schema, type Types } from 'mongoose';

export interface IStartup {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  websiteUrl: string;
  contactEmail: string;
  contactPhone: string;
  industry: string;
  businessInfo: string;
  plan: 'Starter' | 'Growth' | 'Pro' | 'Enterprise';
  monthlyConversationLimit: number;
  ownerId: Types.ObjectId;
  isPublicChatEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const startupSchema = new Schema<IStartup>(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    description: { type: String, default: '', maxlength: 1000 },
    websiteUrl: { type: String, default: '', maxlength: 300 },
    contactEmail: { type: String, default: '', lowercase: true, trim: true },
    contactPhone: { type: String, default: '', trim: true },
    industry: { type: String, default: 'SaaS', trim: true, maxlength: 100 },
    businessInfo: { type: String, default: '', maxlength: 4000 },
    plan: {
      type: String,
      enum: ['Starter', 'Growth', 'Pro', 'Enterprise'],
      default: 'Pro',
    },
    monthlyConversationLimit: { type: Number, default: 1000 },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    isPublicChatEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Startup = mongoose.model<IStartup>('Startup', startupSchema);
