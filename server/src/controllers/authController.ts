import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { ChatbotSettings, PasswordResetToken, RefreshToken, Startup, User } from '../models/index.js';
import {
  clearRefreshCookie,
  hashToken,
  issueTokens,
  serializeUser,
  setRefreshCookie,
  verifyRefreshToken,
} from '../services/tokenService.js';
import { toSlug } from '../utils/slug.js';

async function uniqueStartupSlug(name: string): Promise<string> {
  const base = toSlug(name);
  let candidate = base;
  let counter = 1;
  while (await Startup.exists({ slug: candidate })) {
    counter += 1;
    candidate = `${base}-${counter}`;
  }
  return candidate;
}

export async function register(req: Request, res: Response) {
  const { name, email, password, companyName, industry } = req.body as {
    name: string;
    email: string;
    password: string;
    companyName: string;
    industry?: string;
  };

  const normalizedEmail = email.toLowerCase().trim();
  const exists = await User.exists({ email: normalizedEmail });
  if (exists) {
    throw new AppError('An account with this email already exists.', 409, 'EMAIL_TAKEN');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  // Never trust a client-supplied role during public registration; owners always start as STARTUP_ADMIN for their own workspace.
  const assignedRole = 'STARTUP_ADMIN' as const;

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: assignedRole,
    lastLoginAt: new Date(),
  });

  const startupName = companyName.trim();
  const slug = await uniqueStartupSlug(startupName);
  const startup = await Startup.create({
    name: startupName,
    slug,
    contactEmail: normalizedEmail,
    industry: industry?.trim() || 'SaaS',
    ownerId: user._id,
  });
  user.startupId = startup._id;
  await user.save();
  await ChatbotSettings.create({ startupId: startup._id });
  const startupData = {
    id: startup._id.toString(),
    name: startup.name,
    slug: startup.slug,
    industry: startup.industry,
    plan: startup.plan,
  };

  const { accessToken, refreshToken, expiresAt } = await issueTokens(user, {
    userAgent: req.headers['user-agent'],
    ip: req.ip,
  });
  setRefreshCookie(res, refreshToken, expiresAt);

  return res.status(201).json({
    success: true,
    data: {
      user: serializeUser(user),
      startup: startupData,
      accessToken,
      refreshToken,
    },
  });
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body as { email: string; password: string };
  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user || !user.isActive) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const startup = user.startupId ? await Startup.findById(user.startupId).lean() : null;
  const { accessToken, refreshToken, expiresAt } = await issueTokens(user, {
    userAgent: req.headers['user-agent'],
    ip: req.ip,
  });
  setRefreshCookie(res, refreshToken, expiresAt);

  return res.json({
    success: true,
    data: {
      user: serializeUser(user),
      startup: startup
        ? {
            id: startup._id.toString(),
            name: startup.name,
            slug: startup.slug,
            industry: startup.industry,
            plan: startup.plan,
            websiteUrl: startup.websiteUrl,
            description: startup.description,
          }
        : null,
      accessToken,
      refreshToken,
    },
  });
}

export async function refresh(req: Request, res: Response) {
  const incoming = (req.cookies?.refreshToken as string | undefined) || (req.body?.refreshToken as string | undefined);
  if (!incoming) {
    throw new AppError('Refresh token is required.', 401, 'NO_REFRESH_TOKEN');
  }

  let payload: { sub: string; jti: string };
  try {
    payload = verifyRefreshToken(incoming);
  } catch {
    clearRefreshCookie(res);
    throw new AppError('Invalid or expired refresh token.', 401, 'INVALID_REFRESH_TOKEN');
  }

  const tokenHash = hashToken(incoming);
  const stored = await RefreshToken.findOne({ tokenHash, revokedAt: null });
  if (!stored || stored.expiresAt < new Date()) {
    clearRefreshCookie(res);
    throw new AppError('Refresh token revoked or expired.', 401, 'INVALID_REFRESH_TOKEN');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    throw new AppError('Account not found or inactive.', 401, 'UNAUTHORIZED');
  }

  // Rotate refresh token
  stored.revokedAt = new Date();
  await stored.save();

  const { accessToken, refreshToken, expiresAt } = await issueTokens(user, {
    userAgent: req.headers['user-agent'],
    ip: req.ip,
  });
  setRefreshCookie(res, refreshToken, expiresAt);

  return res.json({
    success: true,
    data: { accessToken, refreshToken, user: serializeUser(user) },
  });
}

export async function logout(req: Request, res: Response) {
  const incoming = (req.cookies?.refreshToken as string | undefined) || (req.body?.refreshToken as string | undefined);
  if (incoming) {
    await RefreshToken.updateOne({ tokenHash: hashToken(incoming) }, { revokedAt: new Date() });
  }
  clearRefreshCookie(res);
  return res.json({ success: true, data: { message: 'Logged out successfully.' } });
}

export async function me(req: Request, res: Response) {
  const user = await User.findById(req.auth!.userId);
  if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');
  const startup = user.startupId ? await Startup.findById(user.startupId).lean() : null;
  return res.json({
    success: true,
    data: {
      user: serializeUser(user),
      startup: startup
        ? {
            id: startup._id.toString(),
            name: startup.name,
            slug: startup.slug,
            industry: startup.industry,
            plan: startup.plan,
            websiteUrl: startup.websiteUrl,
            description: startup.description,
            contactEmail: startup.contactEmail,
            contactPhone: startup.contactPhone,
            businessInfo: startup.businessInfo,
            monthlyConversationLimit: startup.monthlyConversationLimit,
          }
        : null,
    },
  });
}

export async function changePassword(req: Request, res: Response) {
  const { currentPassword, newPassword } = req.body as { currentPassword: string; newPassword: string };
  const user = await User.findById(req.auth!.userId).select('+passwordHash');
  if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');

  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) throw new AppError('Current password is incorrect.', 400, 'WRONG_PASSWORD');

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();

  // Revoke existing refresh tokens
  await RefreshToken.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });

  return res.json({ success: true, data: { message: 'Password updated successfully.' } });
}

export async function forgotPassword(req: Request, res: Response) {
  const { email } = req.body as { email: string };
  const user = await User.findOne({ email: email.toLowerCase().trim() });

  // Always return neutral success message to avoid email enumeration
  if (!user) {
    return res.json({
      success: true,
      data: { message: 'If an account exists for that email, a password reset link has been generated.' },
    });
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  await PasswordResetToken.create({
    userId: user._id,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + env.passwordResetExpiresMinutes * 60_000),
  });

  return res.json({
    success: true,
    data: {
      message: 'If an account exists for that email, a password reset link has been generated.',
      ...(env.exposeResetTokenInDev ? { debugResetToken: rawToken } : {}),
    },
  });
}

export async function resetPassword(req: Request, res: Response) {
  const { token, newPassword } = req.body as { token: string; newPassword: string };
  const record = await PasswordResetToken.findOne({ tokenHash: hashToken(token), usedAt: null });
  if (!record || record.expiresAt < new Date()) {
    throw new AppError('Reset token is invalid or expired.', 400, 'INVALID_RESET_TOKEN');
  }

  const user = await User.findById(record.userId).select('+passwordHash');
  if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();

  record.usedAt = new Date();
  await record.save();
  await RefreshToken.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });

  return res.json({ success: true, data: { message: 'Password has been reset successfully.' } });
}
