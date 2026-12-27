import type { NextFunction, Request, Response } from 'express';
import { User, type UserRole } from '../models/index.js';
import { verifyAccessToken } from '../services/tokenService.js';
import { AppError } from './errorHandler.js';

export interface AuthContext {
  userId: string;
  email: string;
  role: UserRole;
  startupId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    if (token) return token;
  }
  return null;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }

    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub).select('_id email role startupId isActive').lean();
    if (!user || !user.isActive) {
      throw new AppError('Account not found or inactive.', 401, 'UNAUTHORIZED');
    }

    req.auth = {
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
      startupId: user.startupId ? user.startupId.toString() : null,
    };
    next();
  } catch (err) {
    if (err instanceof AppError) return next(err);
    next(new AppError('Invalid or expired access token.', 401, 'INVALID_TOKEN'));
  }
}

export async function optionalAuthenticate(req: Request, _res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) return next();
  try {
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub).select('_id email role startupId isActive').lean();
    if (user && user.isActive) {
      req.auth = {
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
        startupId: user.startupId ? user.startupId.toString() : null,
      };
    }
  } catch {
    // ignore invalid optional token for public endpoints
  }
  next();
}

export function authorize(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }
    if (!roles.includes(req.auth.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN'));
    }
    next();
  };
}

export function requireStartup(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth) {
    return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
  }
  if (!req.auth.startupId) {
    return next(new AppError('No startup workspace linked to this account.', 403, 'NO_STARTUP'));
  }
  next();
}

export function assertSameStartup(req: Request, targetStartupId: string | null | undefined) {
  if (!req.auth?.startupId || !targetStartupId || req.auth.startupId !== targetStartupId.toString()) {
    throw new AppError('Resource not found or access denied.', 404, 'NOT_FOUND');
  }
}
