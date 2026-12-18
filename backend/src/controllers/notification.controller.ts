import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import {
  isWebPushConfigured,
  notificationService,
} from '../services/notification.service.js';
import { unauthorized } from '../utils/errors.js';

export const notificationController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await notificationService.listNotifications(req.auth.userId);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async markRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await notificationService.markRead(
        req.auth.userId,
        String(req.params.id),
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async markAllRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await notificationService.markAllRead(req.auth.userId);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async getVapidPublicKey(_req: Request, res: Response): Promise<void> {
    res.json({
      success: true,
      data: {
        configured: isWebPushConfigured(),
        publicKey: isWebPushConfigured() ? env.VAPID_PUBLIC_KEY : null,
      },
    });
  },

  async subscribePush(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await notificationService.subscribePush(req.auth.userId, req.body);
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async unsubscribePush(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await notificationService.unsubscribePush(
        req.auth.userId,
        String(req.body.endpoint),
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
};
