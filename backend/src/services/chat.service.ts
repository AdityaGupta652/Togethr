import { chatModel } from '../models/chat.model.js';
import { userModel } from '../models/user.model.js';
import { getIO } from '../sockets/socketRegistry.js';
import { newUuid } from '../utils/crypto.js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';
import { mediaUploadService } from './mediaUpload.service.js';

export const chatService = {
  // E2EE Public Key Bundles
  registerKeyBundle(
    userId: string,
    input: {
      deviceId: string;
      identityPublicKey: string;
      signedPrekeyId: number;
      signedPrekeyPublic: string;
      signedPrekeySignature: string;
      oneTimePrekeys?: string[];
    },
  ) {
    return chatModel.upsertDeviceKeyBundle({ userId, ...input });
  },

  async getParticipantKeyBundles(requesterId: string, conversationId: string) {
    const isMember = await chatModel.isParticipant(conversationId, requesterId);
    if (!isMember) throw forbidden('You are not a participant in this conversation');

    const conversations = await chatModel.listConversationsForUser(requesterId);
    const conv = conversations.find((c) => c.id === conversationId);
    if (!conv) throw notFound('Conversation not found');

    const userIds = conv.participants.map((p) => p.userId);
    return chatModel.getLatestKeyBundlesForUsers(userIds);
  },

  async getUserKeyBundle(userId: string) {
    const bundles = await chatModel.getLatestKeyBundlesForUsers([userId]);
    if (bundles.length === 0) {
      throw notFound('No E2EE device key bundle registered for this user');
    }
    return bundles[0];
  },

  // Conversations
  listConversations(userId: string) {
    return chatModel.listConversationsForUser(userId);
  },

  async createOrGetConversation(
    creatorId: string,
    input: {
      type: 'direct' | 'group';
      title?: string;
      participantIds: string[];
      disappearingTtlSec?: number | null;
    },
  ) {
    const otherIds = Array.from(new Set(input.participantIds.filter((id) => id !== creatorId)));
    if (otherIds.length === 0) {
      throw badRequest('At least one other participant is required');
    }

    for (const pid of otherIds) {
      const exists = await userModel.findById(pid);
      if (!exists) throw notFound(`Participant ${pid} not found`);
    }

    if (input.type === 'direct') {
      if (otherIds.length !== 1) {
        throw badRequest('Direct conversations require exactly one other participant');
      }
      const existingId = await chatModel.findDirectConversation(creatorId, otherIds[0]);
      if (existingId) {
        const list = await chatModel.listConversationsForUser(creatorId);
        const existing = list.find((c) => c.id === existingId);
        if (existing) return existing;
      }
    }

    const newId = await chatModel.createConversation({
      type: input.type,
      title: input.type === 'group' ? input.title ?? 'Group Chat' : null,
      createdBy: creatorId,
      participantIds: otherIds,
      disappearingTtlSec: input.disappearingTtlSec ?? null,
    });

    const list = await chatModel.listConversationsForUser(creatorId);
    return list.find((c) => c.id === newId) ?? { id: newId };
  },

  async updateConversationSettings(
    userId: string,
    conversationId: string,
    patch: { title?: string; disappearingTtlSec?: number | null },
  ) {
    const member = await chatModel.isParticipant(conversationId, userId);
    if (!member) throw forbidden('You are not a participant in this conversation');
    await chatModel.updateConversationSettings(conversationId, patch);
    return { updated: true };
  },

  // Messages & Media Sharing
  async listMessages(userId: string, conversationId: string, limit?: number) {
    const member = await chatModel.isParticipant(conversationId, userId);
    if (!member) throw forbidden('You are not a participant in this conversation');

    const messages = await chatModel.listMessages(conversationId, limit);
    await chatModel.markConversationRead(conversationId, userId);
    getIO()?.to(`conv:${conversationId}`).emit('chat:receipt', {
      conversationId,
      userId,
      readAt: new Date().toISOString(),
    });
    return messages;
  },

  async sendMessage(
    senderId: string,
    conversationId: string,
    input: {
      messageType: 'text' | 'image' | 'video' | 'link' | 'media_share';
      ciphertext: string;
      encryptionHeader?: Record<string, unknown> | null;
      isE2ee: boolean;
      sharedLinkUrl?: string | null;
      attachment?: {
        buffer: Buffer;
        mediaKind: 'image' | 'video';
        mimeType: string;
        encryptedKeyIvJson?: string | null;
      };
    },
  ) {
    const member = await chatModel.isParticipant(conversationId, senderId);
    if (!member) throw forbidden('You are not a participant in this conversation');

    const conv = await chatModel.findConversationById(conversationId);
    if (!conv) throw notFound('Conversation not found');

    const ttlSec = conv.disappearing_ttl_sec ? Number(conv.disappearing_ttl_sec) : null;
    const expiresAt = ttlSec ? new Date(Date.now() + ttlSec * 1000) : null;

    const messageId = await chatModel.createMessage({
      conversationId,
      senderId,
      messageType: input.messageType,
      ciphertext: input.ciphertext,
      encryptionHeader: input.encryptionHeader ?? null,
      isE2ee: input.isE2ee,
      sharedLinkUrl: input.sharedLinkUrl ?? null,
      expiresAt,
    });

    if (input.attachment) {
      const attachmentId = newUuid();
      const storageKey = await mediaUploadService.saveEncryptedBlob(
        input.attachment.buffer,
        attachmentId,
      );
      await chatModel.createPendingAttachment({
        id: attachmentId,
        messageId,
        mediaKind: input.attachment.mediaKind,
        storageKey,
        mimeType: input.attachment.mimeType,
        byteSize: input.attachment.buffer.byteLength,
        encryptedKeyIvJson: input.attachment.encryptedKeyIvJson ?? null,
      });
    }

    const recent = await chatModel.listMessages(conversationId, 10);
    const created = recent.find((m) => m.id === messageId) ?? recent[recent.length - 1];
    if (created) {
      getIO()?.to(`conv:${conversationId}`).emit('chat:message', created);
    }
    return created;
  },

  async deleteMessage(userId: string, messageId: string) {
    const msg = await chatModel.findMessageById(messageId);
    if (!msg) throw notFound('Message not found');
    if (String(msg.sender_id) !== userId) {
      throw forbidden('Only the sender can delete this message');
    }
    await chatModel.softDeleteMessage(messageId, userId);
    getIO()?.to(`conv:${String(msg.conversation_id)}`).emit('chat:deleted', {
      conversationId: String(msg.conversation_id),
      messageId,
    });
    return { deleted: true };
  },

  async toggleReaction(userId: string, messageId: string, emoji: string) {
    const msg = await chatModel.findMessageById(messageId);
    if (!msg) throw notFound('Message not found');

    const convId = String(msg.conversation_id);
    const member = await chatModel.isParticipant(convId, userId);
    if (!member) throw forbidden('You are not a participant in this conversation');

    const added = await chatModel.toggleReaction(messageId, userId, emoji);
    getIO()?.to(`conv:${convId}`).emit('chat:reaction', {
      conversationId: convId,
      messageId,
      userId,
      emoji,
      added,
    });
    return { messageId, emoji, added };
  },

  async listSharedMedia(
    userId: string,
    conversationId: string,
    type: 'image' | 'video' | 'link',
  ) {
    const member = await chatModel.isParticipant(conversationId, userId);
    if (!member) throw forbidden('You are not a participant in this conversation');
    return chatModel.listSharedMedia(conversationId, type);
  },
};
