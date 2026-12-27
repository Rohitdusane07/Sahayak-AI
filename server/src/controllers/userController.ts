import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { User } from '../models/index.js';
import { serializeUser } from '../services/tokenService.js';

export async function getProfile(req: Request, res: Response) {
  const user = await User.findById(req.auth!.userId);
  if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');
  return res.json({ success: true, data: serializeUser(user) });
}

export async function updateProfile(req: Request, res: Response) {
  const { name, phone } = req.body as { name?: string; phone?: string };
  const user = await User.findById(req.auth!.userId);
  if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');

  if (name !== undefined) {
    user.name = name.trim();
    user.avatarInitials = user.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
  }
  if (phone !== undefined) user.phone = phone.trim();

  await user.save();
  return res.json({ success: true, data: serializeUser(user) });
}

export async function listTeamMembers(req: Request, res: Response) {
  const users = await User.find({ startupId: req.auth!.startupId }).sort({ createdAt: -1 });
  return res.json({ success: true, data: users.map(serializeUser) });
}

export async function inviteSupportAgent(req: Request, res: Response) {
  const { name, email, password } = req.body as { name: string; email: string; password: string };
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.exists({ email: normalizedEmail });
  if (existing) {
    throw new AppError('A user with this email already exists.', 409, 'EMAIL_TAKEN');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const agent = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'SUPPORT_AGENT',
    startupId: req.auth!.startupId,
  });

  return res.status(201).json({ success: true, data: serializeUser(agent) });
}

export async function removeTeamMember(req: Request, res: Response) {
  const { id } = req.params;
  if (id === req.auth!.userId) {
    throw new AppError('You cannot remove your own admin account.', 400, 'SELF_DELETE');
  }
  const deleted = await User.findOneAndDelete({
    _id: id,
    startupId: req.auth!.startupId,
    role: 'SUPPORT_AGENT',
  });
  if (!deleted) throw new AppError('Team member not found.', 404, 'NOT_FOUND');
  return res.json({ success: true, data: { deleted: true } });
}
