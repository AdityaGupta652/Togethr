import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { chatController } from '../controllers/chat.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { badRequest } from '../utils/errors.js';
import {
  createConversationSchema,
  registerKeyBundleSchema,
  sendMessageSchema,
  toggleReactionSchema,
  updateConversationSettingsSchema,
} from '../validators/social.validator.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_UPLOAD_MB * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const allowed =
      file.mimetype === 'application/octet-stream' ||
      file.mimetype.startsWith('image/') ||
      file.mimetype.startsWith('video/');
    if (!allowed) {
      cb(badRequest('Unsupported media attachment MIME type'));
      return;
    }
    cb(null, true);
  },
});

export const chatRouter = Router();

// E2EE Device Public Key Bundles
chatRouter.post(
  '/keys/bundle',
  requireAuth,
  validateBody(registerKeyBundleSchema),
  chatController.registerKeyBundle,
);
chatRouter.get('/keys/bundle/:userId', requireAuth, chatController.getUserKeyBundle);

// Conversations
chatRouter.get('/conversations', requireAuth, chatController.listConversations);
chatRouter.post(
  '/conversations',
  requireAuth,
  validateBody(createConversationSchema),
  chatController.createConversation,
);
chatRouter.patch(
  '/conversations/:id/settings',
  requireAuth,
  validateBody(updateConversationSettingsSchema),
  chatController.updateConversationSettings,
);
chatRouter.get('/conversations/:id/keys', requireAuth, chatController.getConversationKeyBundles);

// Messages & Media Sharing
chatRouter.get('/conversations/:id/messages', requireAuth, chatController.listMessages);
chatRouter.post(
  '/conversations/:id/messages',
  requireAuth,
  validateBody(sendMessageSchema),
  chatController.sendMessage,
);
chatRouter.post(
  '/conversations/:id/media-message',
  requireAuth,
  upload.single('file'),
  chatController.sendMediaMessage,
);
chatRouter.get('/conversations/:id/media', requireAuth, chatController.listSharedMedia);

chatRouter.delete('/messages/:id', requireAuth, chatController.deleteMessage);
chatRouter.post(
  '/messages/:id/reactions',
  requireAuth,
  validateBody(toggleReactionSchema),
  chatController.toggleReaction,
);

// Signed Encrypted Attachment Access
chatRouter.get(
  '/media/signed/:attachmentId',
  requireAuth,
  chatController.getSignedAttachmentUrl,
);
chatRouter.get('/media/blob/:attachmentId', chatController.downloadSignedAttachmentBlob);
