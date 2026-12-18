import type { NextFunction, Request, Response } from 'express';
import { websiteService } from '../services/website.service.js';
import { unauthorized } from '../utils/errors.js';

export const websiteController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = typeof req.query.q === 'string' ? req.query.q : undefined;
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const onlyFavourites = req.query.favourites === 'true';

      const websites = await websiteService.listWebsites({
        query,
        category,
        onlyFavourites,
        userId: req.auth?.userId,
      });
      res.json({ success: true, data: { websites } });
    } catch (err) {
      next(err);
    }
  },

  async addFavourite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await websiteService.toggleFavourite(
        req.auth.userId,
        String(req.params.id),
        true,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async removeFavourite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await websiteService.toggleFavourite(
        req.auth.userId,
        String(req.params.id),
        false,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
};
