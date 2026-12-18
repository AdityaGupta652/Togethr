import type { NextFunction, Request, Response } from 'express';
import { friendService } from '../services/friend.service.js';
import { getIO, isUserOnline } from '../sockets/socketRegistry.js';
import { unauthorized } from '../utils/errors.js';

export const friendController = {
  async listFriends(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const friends = await friendService.listFriends(req.auth.userId);
      const enriched = friends.map((f) => ({
        ...f,
        isOnline: f.privacyOnlineStatus !== 'nobody' && isUserOnline(f.id),
      }));
      res.json({ success: true, data: { friends: enriched } });
    } catch (err) {
      next(err);
    }
  },

  async listRequests(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const requests = await friendService.listPendingRequests(req.auth.userId);
      res.json({ success: true, data: { requests } });
    } catch (err) {
      next(err);
    }
  },

  async sendRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await friendService.sendRequest(req.auth.userId, req.body.receiverId);
      getIO()?.to(`user:${req.body.receiverId}`).emit('notification:new', {
        type: 'friend_request',
        fromUserId: req.auth.userId,
      });
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async respondToRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await friendService.respondToRequest(
        req.auth.userId,
        String(req.params.id),
        req.body.action,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async removeFriend(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await friendService.removeFriend(
        req.auth.userId,
        String(req.params.friendId),
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
};
