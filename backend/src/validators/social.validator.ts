import { z } from 'zod';

export const sendFriendRequestSchema = z.object({
  receiverId: z.string().uuid('Valid receiverId is required'),
});

export const respondFriendRequestSchema = z.object({
  action: z.enum(['accept', 'reject', 'cancel']),
});

export const registerKeyBundleSchema = z.object({
  deviceId: z.string().trim().min(4).max(64),
  identityPublicKey: z.string().min(20),
  signedPrekeyId: z.number().int().nonnegative(),
  signedPrekeyPublic: z.string().min(20),
  signedPrekeySignature: z.string().min(20),
  oneTimePrekeys: z.array(z.string().min(20)).max(50).optional(),
});

export const createConversationSchema = z.object({
  type: z.enum(['direct', 'group']),
  title: z.string().trim().min(1).max(120).optional(),
  participantIds: z.array(z.string().uuid()).min(1).max(50),
  disappearingTtlSec: z.number().int().min(10).max(604800).nullable().optional(),
});

export const updateConversationSettingsSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  disappearingTtlSec: z.number().int().min(10).max(604800).nullable().optional(),
});

export const sendMessageSchema = z.object({
  messageType: z.enum(['text', 'image', 'video', 'link', 'media_share']).default('text'),
  ciphertext: z.string().min(1).max(65000),
  encryptionHeader: z.record(z.unknown()).nullable().optional(),
  isE2ee: z.boolean().default(true),
  sharedLinkUrl: z.string().url().max(1024).nullable().optional(),
  attachmentIds: z.array(z.string().uuid()).max(10).optional(),
});

export const toggleReactionSchema = z.object({
  emoji: z.string().trim().min(1).max(16),
});
