import { Router } from 'express';
import { websiteController } from '../controllers/website.controller.js';
import { optionalAuth, requireAuth } from '../middleware/auth.middleware.js';

export const websiteRouter = Router();

websiteRouter.get('/', optionalAuth, websiteController.list);
websiteRouter.post('/:id/favourite', requireAuth, websiteController.addFavourite);
websiteRouter.delete('/:id/favourite', requireAuth, websiteController.removeFavourite);
