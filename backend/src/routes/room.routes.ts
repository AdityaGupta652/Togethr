import { Router } from 'express';
import { roomController } from '../controllers/room.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import {
  createRoomMessageSchema,
  createRoomSchema,
  inviteFriendsSchema,
  toggleRoomReactionSchema,
  updateRoomPermissionsSchema,
  updateRoomSourceSchema,
} from '../validators/room.validator.js';

export const roomRouter = Router();

roomRouter.use(requireAuth);

roomRouter.get('/recent', roomController.listRecent);
roomRouter.post('/', validateBody(createRoomSchema), roomController.createRoom);
roomRouter.get('/:code', roomController.getByCode);
roomRouter.post('/:code/join', roomController.joinRoom);
roomRouter.post('/:code/leave', roomController.leaveRoom);
roomRouter.post('/:code/invite', validateBody(inviteFriendsSchema), roomController.inviteFriends);
roomRouter.patch(
  '/:code/permissions',
  validateBody(updateRoomPermissionsSchema),
  roomController.updatePermissions,
);
roomRouter.patch(
  '/:code/source',
  validateBody(updateRoomSourceSchema),
  roomController.updateSource,
);
roomRouter.get('/:code/messages', roomController.listMessages);
roomRouter.post(
  '/:code/messages',
  validateBody(createRoomMessageSchema),
  roomController.sendMessage,
);
roomRouter.post(
  '/:code/messages/:messageId/reactions',
  validateBody(toggleRoomReactionSchema),
  roomController.toggleReaction,
);
