import type { NextFunction, Request, Response } from 'express';
import { chatService } from '../services/chat.service.js';
import { mediaUploadService } from '../services/mediaUpload.service.js';
import { badRequest, unauthorized } from '../utils/errors.js';

export const chatController = {
  // E2EE Keys
  async registerKeyBundle(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      await chatService.registerKeyBundle(req.auth.userId, req.body);
      res.json({ success: true, data: { registered: true } });
    } catch (err) {
      next(err);
    }
  },

  async getConversationKeyBundles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const bundles = await chatService.getParticipantKeyBundles(
        req.auth.userId,
        String(req.params.id),
      );
      res.json({ success: true, data: { bundles } });
    } catch (err) {
      next(err);
    }
  },

  async getUserKeyBundle(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const bundle = await chatService.getUserKeyBundle(String(req.params.userId));
      res.json({ success: true, data: { bundle } });
    } catch (err) {
      next(err);
    }
  },

  // Conversations
  async listConversations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const conversations = await chatService.listConversations(req.auth.userId);
      res.json({ success: true, data: { conversations } });
    } catch (err) {
      next(err);
    }
  },

  async createConversation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const conversation = await chatService.createOrGetConversation(req.auth.userId, req.body);
      res.status(201).json({ success: true, data: { conversation } });
    } catch (err) {
      next(err);
    }
  },

  async updateConversationSettings(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await chatService.updateConversationSettings(
        req.auth.userId,
        String(req.params.id),
        req.body,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  // Messages & Shared Media
  async listMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const limit = req.query.limit ? Number(req.query.limit) : 50;
      const messages = await chatService.listMessages(
        req.auth.userId,
        String(req.params.id),
        limit,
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
      const message = await chatService.sendMessage(
        req.auth.userId,
        String(req.params.id),
        req.body,
      );
      res.status(201).json({ success: true, data: { message } });
    } catch (err) {
      next(err);
    }
  },

  async sendMediaMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      if (!req.file) {
        next(badRequest('Encrypted attachment file is required'));
        return;
      }

      const mediaKind = req.body.mediaKind === 'video' ? 'video' : 'image';
      const ciphertext = String(req.body.ciphertext || '');
      if (!ciphertext) {
        next(badRequest('Message ciphertext is required'));
        return;
      }

      let encryptionHeader: Record<string, unknown> | null = null;
      if (req.body.encryptionHeader) {
        try {
          encryptionHeader = JSON.parse(String(req.body.encryptionHeader)) as Record<
            string,
            unknown
          >;
        } catch {
          next(badRequest('Invalid encryptionHeader JSON'));
          return;
        }
      }

      const message = await chatService.sendMessage(req.auth.userId, String(req.params.id), {
        messageType: mediaKind,
        ciphertext,
        encryptionHeader,
        isE2ee: req.body.isE2ee !== 'false',
        attachment: {
          buffer: req.file.buffer,
          mediaKind,
          mimeType: String(req.body.originalMimeType || req.file.mimetype),
          encryptedKeyIvJson: req.body.encryptedKeyIvJson
            ? String(req.body.encryptedKeyIvJson)
            : null,
        },
      });
      res.status(201).json({ success: true, data: { message } });
    } catch (err) {
      next(err);
    }
  },

  async deleteMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await chatService.deleteMessage(req.auth.userId, String(req.params.id));
      res.json({ success: true, data: result });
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
      const result = await chatService.toggleReaction(
        req.auth.userId,
        String(req.params.id),
        req.body.emoji,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async listSharedMedia(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const rawType = String(req.query.type || 'image');
      if (rawType !== 'image' && rawType !== 'video' && rawType !== 'link') {
        next(badRequest('type must be image, video, or link'));
        return;
      }
      const items = await chatService.listSharedMedia(
        req.auth.userId,
        String(req.params.id),
        rawType,
      );
      res.json({ success: true, data: { items } });
    } catch (err) {
      next(err);
    }
  },

  async getSignedAttachmentUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const signed = await mediaUploadService.getSignedAttachmentUrl(
        req.auth.userId,
        String(req.params.attachmentId),
      );
      res.json({ success: true, data: signed });
    } catch (err) {
      next(err);
    }
  },

  async downloadSignedAttachmentBlob(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const uid = typeof req.query.uid === 'string' ? req.query.uid : '';
      const exp = Number(req.query.exp || 0);
      const sig = typeof req.query.sig === 'string' ? req.query.sig : '';
      const { buffer, mimeType } = await mediaUploadService.readSignedAttachmentBlob(
        String(req.params.attachmentId),
        uid,
        exp,
        sig,
      );
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Cache-Control', 'private, max-age=120');
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  },
};
