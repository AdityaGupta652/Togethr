import { Router } from 'express';
import { z } from 'zod';
import { notificationController } from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';

const pushSubscribeSchema = z.object({
  endpoint: z.string().url().max(1024),
  keys: z.object({
    p256dh: z.string().min(10).max(255),
    auth: z.string().min(10).max(255),
  }),
});

const pushUnsubscribeSchema = z.object({
  endpoint: z.string().url().max(1024),
});

export const notificationRouter = Router();

notificationRouter.get('/vapid-public-key', notificationController.getVapidPublicKey);

notificationRouter.use(requireAuth);

notificationRouter.get('/', notificationController.list);
notificationRouter.post('/read-all', notificationController.markAllRead);
notificationRouter.patch('/:id/read', notificationController.markRead);
notificationRouter.post(
  '/push-subscribe',
  validateBody(pushSubscribeSchema),
  notificationController.subscribePush,
);
notificationRouter.delete(
  '/push-subscribe',
  validateBody(pushUnsubscribeSchema),
  notificationController.unsubscribePush,
);
