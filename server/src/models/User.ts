import mongoose, { Schema, type Types } from 'mongoose';

export type UserRole = 'STARTUP_ADMIN' | 'SUPPORT_AGENT' | 'CUSTOMER';

export interface IUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  startupId?: Types.ObjectId | null;
  phone?: string;
  avatarInitials?: string;
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['STARTUP_ADMIN', 'SUPPORT_AGENT', 'CUSTOMER'],
      default: 'STARTUP_ADMIN',
      index: true,
    },
    startupId: { type: Schema.Types.ObjectId, ref: 'Startup', default: null, index: true },
    phone: { type: String, trim: true, default: '' },
    avatarInitials: { type: String, trim: true, maxlength: 4 },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.pre('save', function (next) {
  if (!this.avatarInitials && this.name) {
    this.avatarInitials = this.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
  }
  next();
});

export const User = mongoose.model<IUser>('User', userSchema);
