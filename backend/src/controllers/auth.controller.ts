import type { NextFunction, Request, Response } from 'express';
import { authService } from '../services/auth.service.js';
import { unauthorized } from '../utils/errors.js';

const REFRESH_COOKIE_NAME = 'togethr_refresh_token';
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function getSessionMeta(req: Request, deviceLabel?: string) {
  return {
    deviceLabel,
    userAgent: req.get('user-agent') ?? undefined,
    ipAddress: req.ip,
  };
}

function isHttpsRequest(req: Request): boolean {
  return req.secure || req.get('x-forwarded-proto') === 'https';
}

function setRefreshCookie(req: Request, res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    path: '/api/v1/auth',
    maxAge: REFRESH_COOKIE_MAX_AGE_MS,
  });
}

function clearRefreshCookie(req: Request, res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    path: '/api/v1/auth',
  });
}

export const authController = {
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.register(req.body, getSessionMeta(req));
      setRefreshCookie(req, res, result.refreshToken);
      res.status(201).json({
        success: true,
        data: {
          user: result.user,
          accessToken: result.accessToken,
          emailVerificationSent: result.emailVerificationSent ?? false,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.login(
        req.body,
        getSessionMeta(req, req.body.deviceLabel),
      );
      setRefreshCookie(req, res, result.refreshToken);
      res.json({
        success: true,
        data: {
          user: result.user,
          accessToken: result.accessToken,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const token =
        (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ||
        (req.body?.refreshToken as string | undefined);
      if (!token) {
        next(unauthorized('Missing refresh token'));
        return;
      }
      const result = await authService.refresh(token);
      setRefreshCookie(req, res, result.refreshToken);
      res.json({
        success: true,
        data: {
          user: result.user,
          accessToken: result.accessToken,
        },
      });
    } catch (err) {
      clearRefreshCookie(req, res);
      next(err);
    }
  },

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (req.auth) {
        await authService.logout(req.auth.sessionId, req.auth.userId);
      }
      clearRefreshCookie(req, res);
      res.json({ success: true, data: { loggedOut: true } });
    } catch (err) {
      next(err);
    }
  },

  async verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await authService.verifyEmail(req.body.token);
      res.json({ success: true, data: { verified: true } });
    } catch (err) {
      next(err);
    }
  },

  async resendVerification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.resendVerification(req.body.email);
      res.json({
        success: true,
        data: {
          message: 'If the account exists and is unverified, a verification link has been issued.',
          delivered: result.delivered,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.forgotPassword(req.body.email);
      res.json({
        success: true,
        data: {
          message: 'If an account matches that email, a password reset link has been issued.',
          delivered: result.delivered,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await authService.resetPassword(req.body.token, req.body.newPassword);
      clearRefreshCookie(req, res);
      res.json({ success: true, data: { reset: true } });
    } catch (err) {
      next(err);
    }
  },

  async googleLogin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.loginWithGoogle(
        req.body.idToken,
        getSessionMeta(req, req.body.deviceLabel),
      );
      setRefreshCookie(req, res, result.refreshToken);
      res.json({
        success: true,
        data: {
          user: result.user,
          accessToken: result.accessToken,
        },
      });
    } catch (err) {
      next(err);
    }
  },
};
