import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { config, db } from '../config/index.js';
import { AppError } from '../utils/errors.js';
declare global {
  namespace Express {
    interface Request {
      userId: string;
      sessionId: string;
    }
  }
}
export const auth: RequestHandler = async (req, _res, next) => {
  try {
    const token = req.cookies.access;
    if (!token) throw new AppError(401, 'Please sign in to continue.');
    const payload = jwt.verify(token, config.JWT_SECRET) as { sub: string; sid: string };
    const session = await db.session.findFirst({
      where: { id: payload.sid, userId: payload.sub, expiresAt: { gt: new Date() } },
    });
    if (!session) throw new AppError(401, 'Session expired.');
    req.userId = payload.sub;
    req.sessionId = payload.sid;
    next();
  } catch (error) {
    next(
      error instanceof AppError
        ? error
        : new AppError(401, 'Session expired. Please sign in again.'),
    );
  }
};
