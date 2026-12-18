import { Router } from 'express';
import { userController } from '../controllers/user.controller.js';
import { optionalAuth, requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import {
  changePasswordSchema,
  updatePrivacySchema,
  updateProfileSchema,
} from '../validators/user.validator.js';

export const userRouter = Router();

userRouter.get('/me', requireAuth, userController.getMe);
userRouter.patch('/me', requireAuth, validateBody(updateProfileSchema), userController.updateProfile);
userRouter.patch(
  '/me/privacy',
  requireAuth,
  validateBody(updatePrivacySchema),
  userController.updatePrivacy,
);
userRouter.patch(
  '/me/password',
  requireAuth,
  validateBody(changePasswordSchema),
  userController.changePassword,
);
userRouter.get('/me/sessions', requireAuth, userController.listSessions);
userRouter.delete('/me/sessions/:sessionId', requireAuth, userController.revokeSession);

userRouter.get('/search', optionalAuth, userController.searchUsers);
userRouter.get('/:username', optionalAuth, userController.getPublicProfile);
