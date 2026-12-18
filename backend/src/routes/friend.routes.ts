import { Router } from 'express';
import { friendController } from '../controllers/friend.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import {
  respondFriendRequestSchema,
  sendFriendRequestSchema,
} from '../validators/social.validator.js';

export const friendRouter = Router();

friendRouter.use(requireAuth);

friendRouter.get('/', friendController.listFriends);
friendRouter.get('/requests', friendController.listRequests);
friendRouter.post('/requests', validateBody(sendFriendRequestSchema), friendController.sendRequest);
friendRouter.patch(
  '/requests/:id',
  validateBody(respondFriendRequestSchema),
  friendController.respondToRequest,
);
friendRouter.delete('/:friendId', friendController.removeFriend);
