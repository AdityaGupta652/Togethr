import type { NextFunction, Request, Response } from 'express';
import { sessionModel } from '../models/session.model.js';
import { unauthorized } from '../utils/errors.js';
import { verifyAccessToken } from '../utils/jwt.js';

export interface AuthContext {
  userId: string;
  sessionId: string;
  email: string;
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
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  return header.slice(7).trim();
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      next(unauthorized('Missing bearer access token'));
      return;
    }

    const payload = verifyAccessToken(token);
    const activeSession = await sessionModel.findActiveById(payload.sessionId);
    if (!activeSession || activeSession.user_id !== payload.sub) {
      next(unauthorized('Session has expired or been revoked'));
      return;
    }

    req.auth = {
      userId: payload.sub,
      sessionId: payload.sessionId,
      email: payload.email,
    };
    next();
  } catch {
    next(unauthorized('Invalid or expired access token'));
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      next();
      return;
    }
    const payload = verifyAccessToken(token);
    const activeSession = await sessionModel.findActiveById(payload.sessionId);
    if (activeSession && activeSession.user_id === payload.sub) {
      req.auth = {
        userId: payload.sub,
        sessionId: payload.sessionId,
        email: payload.email,
      };
    }
  } catch {
    // Ignore invalid optional tokens
  }
  next();
}
