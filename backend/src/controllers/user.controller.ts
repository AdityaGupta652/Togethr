import type { NextFunction, Request, Response } from 'express';
import { userService } from '../services/user.service.js';
import { unauthorized } from '../utils/errors.js';

export const userController = {
  async getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const user = await userService.getMe(req.auth.userId);
      res.json({ success: true, data: { user } });
    } catch (err) {
      next(err);
    }
  },

  async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const user = await userService.updateProfile(req.auth.userId, req.body);
      res.json({ success: true, data: { user } });
    } catch (err) {
      next(err);
    }
  },

  async updatePrivacy(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const user = await userService.updatePrivacy(req.auth.userId, req.body);
      res.json({ success: true, data: { user } });
    } catch (err) {
      next(err);
    }
  },

  async changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      await userService.changePassword(
        req.auth.userId,
        req.body.currentPassword,
        req.body.newPassword,
        req.auth.sessionId,
      );
      res.json({ success: true, data: { updated: true } });
    } catch (err) {
      next(err);
    }
  },

  async listSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const sessions = await userService.listSessions(req.auth.userId, req.auth.sessionId);
      res.json({ success: true, data: { sessions } });
    } catch (err) {
      next(err);
    }
  },

  async revokeSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      await userService.revokeSession(req.auth.userId, String(req.params.sessionId));
      res.json({ success: true, data: { revoked: true } });
    } catch (err) {
      next(err);
    }
  },

  async searchUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const users = await userService.searchUsers(q, req.auth?.userId);
      res.json({ success: true, data: { users } });
    } catch (err) {
      next(err);
    }
  },

  async getPublicProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const profile = await userService.getPublicProfile(
        String(req.params.username),
        req.auth?.userId,
      );
      res.json({ success: true, data: { profile } });
    } catch (err) {
      next(err);
    }
  },
};
