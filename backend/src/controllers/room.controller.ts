import type { NextFunction, Request, Response } from 'express';
import { roomService } from '../services/room.service.js';
import { unauthorized } from '../utils/errors.js';

export const roomController = {
  async createRoom(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const room = await roomService.createRoom(req.auth.userId, req.body);
      res.status(201).json({ success: true, data: { room } });
    } catch (err) {
      next(err);
    }
  },

  async listRecent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const rooms = await roomService.listRecentRooms(req.auth.userId);
      res.json({ success: true, data: { rooms } });
    } catch (err) {
      next(err);
    }
  },

  async getByCode(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const room = await roomService.getRoomByCode(req.auth.userId, String(req.params.code));
      res.json({ success: true, data: { room } });
    } catch (err) {
      next(err);
    }
  },

  async joinRoom(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const room = await roomService.joinRoom(req.auth.userId, String(req.params.code));
      res.json({ success: true, data: { room } });
    } catch (err) {
      next(err);
    }
  },

  async leaveRoom(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await roomService.leaveRoom(req.auth.userId, String(req.params.code));
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async inviteFriends(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await roomService.inviteFriends(
        req.auth.userId,
        String(req.params.code),
        req.body.friendIds,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async updatePermissions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await roomService.updatePermissions(
        req.auth.userId,
        String(req.params.code),
        req.body.hostOnlyControls,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async listMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const messages = await roomService.listRoomMessages(
        req.auth.userId,
        String(req.params.code),
      );
      res.json({ success: true, data: { messages } });
    } catch (err) {
      next(err);
    }
  },

  async sendMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const message = await roomService.sendRoomMessage(
        req.auth.userId,
        String(req.params.code),
        req.body.content,
        req.body.sharedUrl,
      );
      res.status(201).json({ success: true, data: { message } });
    } catch (err) {
      next(err);
    }
  },

  async toggleReaction(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await roomService.toggleRoomReaction(
        req.auth.userId,
        String(req.params.code),
        String(req.params.messageId),
        req.body.emoji,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async updateSource(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const room = await roomService.updateSource(
        req.auth.userId,
        String(req.params.code),
        req.body,
      );
      res.json({ success: true, data: { room } });
    } catch (err) {
      next(err);
    }
  },
};
