import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { chatModel } from '../models/chat.model.js';
import { forbidden, notFound, unauthorized } from '../utils/errors.js';

const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'encrypted-media');
const SIGNED_URL_TTL_SEC = 300;

export function signMediaAccessUrl(attachmentId: string, userId: string): {
  url: string;
  expiresAt: number;
} {
  const expiresAt = Math.floor(Date.now() / 1000) + SIGNED_URL_TTL_SEC;
  const payload = `${attachmentId}:${userId}:${expiresAt}`;
  const sig = crypto
    .createHmac('sha256', env.MEDIA_SIGNING_SECRET)
    .update(payload)
    .digest('hex');

  return {
    url: `/api/v1/media/blob/${encodeURIComponent(attachmentId)}?uid=${encodeURIComponent(userId)}&exp=${expiresAt}&sig=${sig}`,
    expiresAt,
  };
}

export function verifyMediaSignature(
  attachmentId: string,
  userId: string,
  exp: number,
  sig: string,
): boolean {
  if (!userId || !exp || !sig) return false;
  if (Math.floor(Date.now() / 1000) > exp) return false;

  const expected = crypto
    .createHmac('sha256', env.MEDIA_SIGNING_SECRET)
    .update(`${attachmentId}:${userId}:${exp}`)
    .digest('hex');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export const mediaUploadService = {
  async saveEncryptedBlob(buffer: Buffer, fileId: string): Promise<string> {
    await fs.mkdir(UPLOAD_ROOT, { recursive: true });
    const safeName = `${fileId}.enc`;
    await fs.writeFile(path.join(UPLOAD_ROOT, safeName), buffer);
    return safeName;
  },

  async getSignedAttachmentUrl(userId: string, attachmentId: string) {
    const attachment = await chatModel.findAttachmentWithConversation(attachmentId);
    if (!attachment) throw notFound('Attachment not found');

    const member = await chatModel.isParticipant(attachment.conversation_id, userId);
    if (!member) throw forbidden('You do not have access to this attachment');

    return signMediaAccessUrl(attachment.id, userId);
  },

  async readSignedAttachmentBlob(
    attachmentId: string,
    userId: string,
    exp: number,
    sig: string,
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    if (!verifyMediaSignature(attachmentId, userId, exp, sig)) {
      throw unauthorized('Invalid or expired signed media URL');
    }

    const attachment = await chatModel.findAttachmentWithConversation(attachmentId);
    if (!attachment) throw notFound('Attachment not found');

    const member = await chatModel.isParticipant(attachment.conversation_id, userId);
    if (!member) throw forbidden('Access revoked');

    const safeFile = path.basename(attachment.storage_key);
    const buffer = await fs.readFile(path.join(UPLOAD_ROOT, safeFile));
    return { buffer, mimeType: 'application/octet-stream' };
  },
};
