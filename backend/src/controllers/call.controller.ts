import type { NextFunction, Request, Response } from 'express';
import { callService } from '../services/call.service.js';
import { isLiveKitConfigured } from '../services/livekit.service.js';
import { unauthorized } from '../utils/errors.js';

export const callController = {
  async status(_req: Request, res: Response): Promise<void> {
    res.json({
      success: true,
      data: {
        livekitConfigured: isLiveKitConfigured(),
      },
    });
  },

  async initiate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await callService.initiateCall(
        req.auth.userId,
        req.body.callType,
        req.body.participantIds,
      );
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async respond(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await callService.respondToCall(
        req.auth.userId,
        String(req.params.id),
        req.body.action,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async getToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const grant = await callService.getCallToken(req.auth.userId, String(req.params.id));
      res.json({ success: true, data: { livekit: grant } });
    } catch (err) {
      next(err);
    }
  },

  async getWatchRoomCallToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await callService.getWatchRoomCallToken(
        req.auth.userId,
        String(req.params.code),
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async endCall(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await callService.endCall(req.auth.userId, String(req.params.id));
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async history(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const calls = await callService.listHistory(req.auth.userId);
      res.json({ success: true, data: { calls } });
    } catch (err) {
      next(err);
    }
  },
};
