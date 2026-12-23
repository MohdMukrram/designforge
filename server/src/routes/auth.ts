import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { store } from '../services/store.js';
import { requireAuth, signToken, AuthRequest } from '../middleware/auth.js';

const router = Router();

// Dedicated brute-force protection for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait a few minutes and try again.' },
});

const signupSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters.')
    .max(32, 'Username cannot exceed 32 characters.')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username may only contain letters, numbers, dots, underscores, or hyphens.'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters.')
    .max(128, 'Password is too long.'),
  displayName: z.string().trim().min(2, 'Display name must be at least 2 characters.').max(60).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
  portal: z.enum(['user', 'admin']).optional(),
});

function firstZodError(err: z.ZodError): string {
  const first = err.errors[0];
  return first?.message || 'Invalid input provided.';
}

router.post('/signup', authLimiter, async (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: firstZodError(parsed.error), details: parsed.error.flatten() });
    return;
  }
  const { email, username, password, displayName } = parsed.data;
  const normalizedEmail = email.toLowerCase();

  if (store.data.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  if (store.data.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    res.status(409).json({ error: 'This username is already taken. Please pick another.' });
    return;
  }

  const now = new Date().toISOString();
  const passwordHash = await bcrypt.hash(password, 10);
  const newUser = {
    id: `user-${crypto.randomUUID()}`,
    email: normalizedEmail,
    username,
    passwordHash,
    role: 'USER' as const,
    isActive: true,
    displayName: displayName || username,
    title: 'Software Engineer',
    bio: '',
    totalXp: 0,
    level: 1,
    currentStreak: 1,
    longestStreak: 1,
    lastActiveAt: now,
    completedLessons: [],
    completedProblems: [],
    completedPatterns: [],
    weakConcepts: [],
    preferences: { theme: 'dark' as const, editorLang: 'typescript' as const },
    createdAt: now,
    updatedAt: now,
  };

  store.data.users.push(newUser);
  store.persist();

  const token = signToken(newUser);
  res.status(201).json({ token, user: store.publicUser(newUser) });
});

router.post('/login', authLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: firstZodError(parsed.error) });
    return;
  }
  const { email, password, portal } = parsed.data;
  const user = store.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (!user) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (!user.isActive) {
    res.status(403).json({ error: 'Your account has been suspended. Please contact an administrator.' });
    return;
  }
  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  // Strict portal check when logging in via dedicated Admin Portal
  if (portal === 'admin' && user.role !== 'ADMIN') {
    res.status(403).json({ error: 'This account does not have Administrator privileges. Please use the User Login.' });
    return;
  }

  user.lastActiveAt = new Date().toISOString();
  store.persist();

  const token = signToken(user);
  res.json({ token, user: store.publicUser(user) });
});

router.post('/logout', (_req, res) => {
  res.json({ ok: true, message: 'Signed out cleanly.' });
});

router.get('/me', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const unlockedIds = new Set(store.data.userAchievements.filter((ua) => ua.userId === user.id).map((ua) => ua.achievementId));
  const achievements = store.data.achievements.map((a) => ({ ...a, unlocked: unlockedIds.has(a.id) }));
  const bookmarks = store.data.bookmarks.filter((b) => b.userId === user.id).map((b) => b.problemId);
  res.json({ user: store.publicUser(user), achievements, bookmarks });
});

router.patch('/profile', requireAuth, (req: AuthRequest, res) => {
  const schema = z.object({
    displayName: z.string().trim().min(2, 'Display name must be at least 2 characters.').max(60).optional(),
    bio: z.string().max(400, 'Bio cannot exceed 400 characters.').optional(),
    title: z.string().trim().max(80).optional(),
    editorLang: z.enum(['typescript', 'python', 'java', 'cpp']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: firstZodError(parsed.error) });
    return;
  }
  const user = req.user!;
  if (parsed.data.displayName) user.displayName = parsed.data.displayName;
  if (parsed.data.bio !== undefined) user.bio = parsed.data.bio;
  if (parsed.data.title !== undefined) user.title = parsed.data.title;
  if (parsed.data.editorLang) user.preferences.editorLang = parsed.data.editorLang;
  user.updatedAt = new Date().toISOString();
  store.persist();
  res.json({ user: store.publicUser(user) });
});

router.post('/change-password', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: z.string().min(6, 'New password must be at least 6 characters.').max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: firstZodError(parsed.error) });
    return;
  }
  const user = req.user!;
  const ok = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!ok) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }
  user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
  user.updatedAt = new Date().toISOString();
  store.persist();
  res.json({ ok: true, message: 'Password updated successfully.' });
});

export default router;
