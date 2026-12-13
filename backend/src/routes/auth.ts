import { Router } from 'express';
import type { Response } from 'express';
import { z } from 'zod';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { createHash, randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';
import { rateLimit } from 'express-rate-limit';
import { config, db } from '../config/index.js';
import { auth } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { verifyFirebaseToken } from '../services/firebase.js';
export const authRouter = Router();
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const cookie = {
  httpOnly: true,
  secure: config.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};
const publicUser = { id: true, name: true, email: true, emailVerified: true, role: true };
const credentials = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(12).max(128),
});
async function session(userId: string, res: Response) {
  const raw = randomBytes(48).toString('hex');
  const s = await db.session.create({
    data: { userId, tokenHash: hash(raw), expiresAt: new Date(Date.now() + 7 * 86400000) },
  });
  setCookies(userId, s.id, raw, res);
}
function setCookies(userId: string, sid: string, raw: string, res: Response) {
  res.cookie(
    'access',
    jwt.sign({ sid }, config.JWT_SECRET, { subject: userId, expiresIn: '15m' }),
    { ...cookie, maxAge: 900000 },
  );
  res.cookie('refresh', raw, { ...cookie, maxAge: 7 * 86400000 });
}
async function sendToken(userId: string, email: string, kind: string) {
  if (!process.env.SMTP_HOST)
    throw new AppError(503, 'Email delivery is temporarily unavailable. Please try again later.');
  const token = randomBytes(32).toString('hex');
  await db.authToken.create({
    data: { userId, tokenHash: hash(token), kind, expiresAt: new Date(Date.now() + 3600000) },
  });
  const link = `${config.APP_ORIGIN}/auth?mode=${kind === 'verify' ? 'verify' : 'reset'}&token=${token}`;
  await nodemailer
    .createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_PORT === '465',
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    })
    .sendMail({
      from: process.env.MAIL_FROM,
      to: email,
      subject: kind === 'verify' ? 'Verify your xmarket email' : 'Reset your xmarket password',
      text: `Open this link within one hour: ${link}`,
    });
}
authRouter.use(
  rateLimit({
    windowMs: 15 * 60000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { message: 'Too many sign-in attempts. Please try again in 15 minutes.' } },
  }),
);
authRouter.post('/register', async (req, res) => {
  const data = credentials.extend({ name: z.string().trim().min(2).max(80) }).parse(req.body);
  if (await db.user.findUnique({ where: { email: data.email } }))
    throw new AppError(409, 'An account already exists for this email.');
  const user = await db.user.create({
    data: {
      name: data.name,
      email: data.email,
      passwordHash: await argon2.hash(data.password),
      settings: { create: {} },
    },
    select: publicUser,
  });
  await db.auditLog.create({ data: { userId: user.id, action: 'REGISTER' } });
  await session(user.id, res);
  res.status(201).json({ data: user });
});
authRouter.post('/login', async (req, res) => {
  const data = credentials.parse(req.body);
  const user = await db.user.findUnique({ where: { email: data.email } });
  if (!user || !(await argon2.verify(user.passwordHash, data.password)))
    throw new AppError(401, 'Invalid email or password.');
  await session(user.id, res);
  await db.auditLog.create({ data: { userId: user.id, action: 'LOGIN' } });
  res.json({ data: await db.user.findUnique({ where: { id: user.id }, select: publicUser }) });
});
authRouter.post('/firebase', async (req, res) => {
  const { idToken } = z.object({ idToken: z.string().min(1).max(10000) }).parse(req.body);
  const identity = await verifyFirebaseToken(idToken);
  const email = z.string().email().parse(identity.email).toLowerCase();
  let user = await db.user.findUnique({ where: { firebaseUid: identity.uid }, select: publicUser });
  if (!user) {
    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      if (
        !identity.email_verified ||
        (existing.firebaseUid && existing.firebaseUid !== identity.uid)
      )
        throw new AppError(
          409,
          'Verify this email in Firebase before linking an existing account.',
        );
      user = await db.user.update({
        where: { id: existing.id },
        data: { firebaseUid: identity.uid, emailVerified: true },
        select: publicUser,
      });
    } else {
      user = await db.user.create({
        data: {
          firebaseUid: identity.uid,
          email,
          name: (identity.name || email.split('@')[0]).slice(0, 80),
          emailVerified: !!identity.email_verified,
          passwordHash: await argon2.hash(randomBytes(48).toString('hex')),
          settings: { create: {} },
        },
        select: publicUser,
      });
    }
  } else if (identity.email_verified && !user.emailVerified) {
    user = await db.user.update({
      where: { id: user.id },
      data: { emailVerified: true },
      select: publicUser,
    });
  }
  await session(user.id, res);
  await db.auditLog.create({ data: { userId: user.id, action: 'FIREBASE_LOGIN' } });
  res.json({ data: user });
});
authRouter.post('/refresh', async (req, res) => {
  const raw = req.cookies.refresh;
  if (typeof raw !== 'string' || !raw)
    throw new AppError(401, 'Session expired. Please sign in again.');
  const rotated = randomBytes(48).toString('hex');
  const s = await db.$transaction(async (tx) => {
    const found = await tx.session.findUnique({ where: { tokenHash: hash(raw) } });
    if (!found || found.expiresAt < new Date()) throw new AppError(401, 'Session expired.');
    const changed = await tx.session.updateMany({
      where: { id: found.id, tokenHash: hash(raw) },
      data: { tokenHash: hash(rotated) },
    });
    if (changed.count !== 1) throw new AppError(401, 'Session already rotated.');
    return found;
  });
  setCookies(s.userId, s.id, rotated, res);
  res.json({ data: { ok: true } });
});
authRouter.post('/logout', async (req, res) => {
  if (req.cookies.refresh)
    await db.session.deleteMany({ where: { tokenHash: hash(req.cookies.refresh) } });
  res
    .clearCookie('access', cookie)
    .clearCookie('refresh', cookie)
    .json({ data: { ok: true } });
});
authRouter.get('/me', auth, async (req, res) => {
  res.json({ data: await db.user.findUnique({ where: { id: req.userId }, select: publicUser }) });
});
authRouter.put('/profile', auth, async (req, res) => {
  const data = z.object({ name: z.string().trim().min(2).max(80) }).parse(req.body);
  res.json({ data: await db.user.update({ where: { id: req.userId }, data, select: publicUser }) });
});
authRouter.post('/send-verification', auth, async (req, res) => {
  const u = await db.user.findUniqueOrThrow({ where: { id: req.userId } });
  await sendToken(u.id, u.email, 'verify');
  res.json({ data: { message: 'Verification email sent.' } });
});
authRouter.post('/forgot-password', async (req, res) => {
  const { email } = z.object({ email: z.string().email().toLowerCase() }).parse(req.body);
  if (!process.env.SMTP_HOST)
    throw new AppError(
      503,
      'Password recovery is temporarily unavailable. Please try again later.',
    );
  const user = await db.user.findUnique({ where: { email } });
  if (user) await sendToken(user.id, email, 'reset');
  res.json({ data: { message: 'If that account exists, a reset link has been sent.' } });
});
for (const kind of ['verify', 'reset'])
  authRouter.post(kind === 'verify' ? '/verify-email' : '/reset-password', async (req, res) => {
    const data = z
      .object({
        token: z.string().min(32),
        password: kind === 'reset' ? z.string().min(12).max(128) : z.string().optional(),
      })
      .parse(req.body);
    const passwordHash = kind === 'reset' ? await argon2.hash(data.password!) : undefined;
    await db.$transaction(async (tx) => {
      const t = await tx.authToken.findUnique({ where: { tokenHash: hash(data.token) } });
      if (!t || t.kind !== kind || t.expiresAt < new Date())
        throw new AppError(400, 'Invalid or expired link.');
      await tx.authToken.delete({ where: { id: t.id } });
      await tx.user.update({
        where: { id: t.userId },
        data: kind === 'verify' ? { emailVerified: true } : { passwordHash },
      });
      if (kind === 'reset') await tx.session.deleteMany({ where: { userId: t.userId } });
    });
    res.json({
      data: { message: kind === 'verify' ? 'Email verified.' : 'Password reset. Please sign in.' },
    });
  });
