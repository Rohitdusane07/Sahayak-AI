import crypto from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { Response } from 'express';
import { env } from '../config/env.js';
import { RefreshToken, type IUser, type UserRole } from '../models/index.js';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  startupId: string | null;
}

export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function signAccessToken(user: IUser): string {
  const payload: AccessTokenPayload = {
    sub: user._id.toString(),
    email: user.email,
    role: user.role,
    startupId: user.startupId ? user.startupId.toString() : null,
  };
  return jwt.sign(payload, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiresIn as SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.jwtAccessSecret) as AccessTokenPayload;
}

export function verifyRefreshToken(token: string): { sub: string; jti: string } {
  return jwt.verify(token, env.jwtRefreshSecret) as { sub: string; jti: string };
}

function parseDurationMs(spec: string, fallbackMs: number): number {
  const match = /^(\d+)([smhd])$/.exec(spec.trim());
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = match[2];
  const map: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return amount * (map[unit] ?? 1000);
}

export async function issueTokens(
  user: IUser,
  meta: { userAgent?: string; ip?: string } = {}
): Promise<{ accessToken: string; refreshToken: string; expiresAt: Date }> {
  const accessToken = signAccessToken(user);
  const jti = crypto.randomUUID();
  const refreshToken = jwt.sign({ sub: user._id.toString(), jti }, env.jwtRefreshSecret, {
    expiresIn: env.jwtRefreshExpiresIn as SignOptions['expiresIn'],
  });
  const expiresAt = new Date(Date.now() + parseDurationMs(env.jwtRefreshExpiresIn, 7 * 86_400_000));

  await RefreshToken.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    userAgent: meta.userAgent ?? '',
    ip: meta.ip ?? '',
    expiresAt,
  });

  return { accessToken, refreshToken, expiresAt };
}

export function setRefreshCookie(res: Response, refreshToken: string, expiresAt: Date) {
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'strict' : 'lax',
    expires: expiresAt,
    path: '/api/auth',
  });
}

export function clearRefreshCookie(res: Response) {
  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'strict' : 'lax',
    path: '/api/auth',
  });
}

export function serializeUser(user: IUser) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    startupId: user.startupId ? user.startupId.toString() : null,
    phone: user.phone ?? '',
    avatarInitials: user.avatarInitials ?? '',
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt ?? null,
    createdAt: user.createdAt,
  };
}
