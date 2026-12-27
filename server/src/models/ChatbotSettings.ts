import mongoose, { Schema, type Types } from 'mongoose';

export interface IChatbotSettings {
  _id: Types.ObjectId;
  startupId: Types.ObjectId;
  assistantName: string;
  welcomeMessage: string;
  voiceEnabled: boolean;
  voiceName: string;
  voiceRate: number;
  voiceVolume: number;
  defaultLanguage: string;
  supportedLanguages: string[];
  autoTranslate: boolean;
  useAiFallback: boolean;
  autoLeadCapture: boolean;
  smartEscalation: boolean;
  similarityThreshold: number;
  businessHours: {
    enabled: boolean;
    timezone: string;
    days: string;
    hours: string;
  };
  availabilityStatus: 'ONLINE' | 'AWAY' | 'OFFLINE';
  brandColor: string;
  createdAt: Date;
  updatedAt: Date;
}

const chatbotSettingsSchema = new Schema<IChatbotSettings>(
  {
    startupId: { type: Schema.Types.ObjectId, ref: 'Startup', required: true, unique: true, index: true },
    assistantName: { type: String, default: 'Sahayak', trim: true, maxlength: 80 },
    welcomeMessage: {
      type: String,
      default:
        "Hello! I'm Sahayak AI, your smart business assistant. Ask me anything about our products, services, or company information. How can I help you today?",
      maxlength: 1000,
    },
    voiceEnabled: { type: Boolean, default: true },
    voiceName: { type: String, default: '', trim: true, maxlength: 160 },
    voiceRate: { type: Number, default: 1, min: 0.5, max: 2 },
    voiceVolume: { type: Number, default: 1, min: 0, max: 1 },
    defaultLanguage: { type: String, default: 'English' },
    supportedLanguages: {
      type: [String],
      default: ['English', 'हिन्दी', 'मराठी', 'Español', 'Français', 'العربية', 'Deutsch'],
    },
    autoTranslate: { type: Boolean, default: true },
    useAiFallback: { type: Boolean, default: true },
    autoLeadCapture: { type: Boolean, default: true },
    smartEscalation: { type: Boolean, default: true },
    similarityThreshold: { type: Number, default: 0.32, min: 0.05, max: 0.95 },
    businessHours: {
      enabled: { type: Boolean, default: true },
      timezone: { type: String, default: 'Asia/Kolkata' },
      days: { type: String, default: 'Mon–Fri' },
      hours: { type: String, default: '09:00–18:00' },
    },
    availabilityStatus: {
      type: String,
      enum: ['ONLINE', 'AWAY', 'OFFLINE'],
      default: 'ONLINE',
    },
    brandColor: { type: String, default: '#3B82F6' },
  },
  { timestamps: true }
);

export const ChatbotSettings = mongoose.model<IChatbotSettings>('ChatbotSettings', chatbotSettingsSchema);
