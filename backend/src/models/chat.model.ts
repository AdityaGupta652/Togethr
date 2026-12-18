import { pool, type PoolConnection, type RowDataPacket } from '../config/database.js';
import { newUuid } from '../utils/crypto.js';

export interface DeviceKeyBundleDto {
  userId: string;
  deviceId: string;
  identityPublicKey: string;
  signedPrekeyId: number;
  signedPrekeyPublic: string;
  signedPrekeySignature: string;
  updatedAt: string;
}

export interface ConversationParticipantDto {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: 'admin' | 'member';
  lastReadAt: string | null;
}

export interface ConversationDto {
  id: string;
  type: 'direct' | 'group';
  title: string | null;
  disappearingTtlSec: number | null;
  updatedAt: string;
  unreadCount: number;
  participants: ConversationParticipantDto[];
}

export interface MessageAttachmentDto {
  id: string;
  mediaKind: 'image' | 'video';
  mimeType: string;
  byteSize: number;
  encryptedKeyIvJson: string | null;
}

export interface MessageReactionDto {
  emoji: string;
  userIds: string[];
}

export interface MessageDto {
  id: string;
  conversationId: string;
  senderId: string;
  senderUsername: string;
  senderDisplayName: string;
  messageType: 'text' | 'image' | 'video' | 'link' | 'media_share';
  ciphertext: string;
  encryptionHeader: Record<string, unknown> | null;
  isE2ee: boolean;
  sharedLinkUrl: string | null;
  expiresAt: string | null;
  createdAt: string;
  attachments: MessageAttachmentDto[];
  reactions: MessageReactionDto[];
}

export const chatModel = {
  // --------------------------------------------------------------------------
  // E2EE PUBLIC KEY BUNDLES
  // --------------------------------------------------------------------------
  async upsertDeviceKeyBundle(input: {
    userId: string;
    deviceId: string;
    identityPublicKey: string;
    signedPrekeyId: number;
    signedPrekeyPublic: string;
    signedPrekeySignature: string;
    oneTimePrekeys?: string[];
  }): Promise<void> {
    await pool.execute(
      `INSERT INTO user_device_keys
         (id, user_id, device_id, identity_public_key, signed_prekey_id, signed_prekey_public, signed_prekey_signature, one_time_prekeys_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, device_id) DO UPDATE SET
         identity_public_key = excluded.identity_public_key,
         signed_prekey_id = excluded.signed_prekey_id,
         signed_prekey_public = excluded.signed_prekey_public,
         signed_prekey_signature = excluded.signed_prekey_signature,
         one_time_prekeys_json = excluded.one_time_prekeys_json,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
      [
        newUuid(),
        input.userId,
        input.deviceId,
        input.identityPublicKey,
        input.signedPrekeyId,
        input.signedPrekeyPublic,
        input.signedPrekeySignature,
        input.oneTimePrekeys ? JSON.stringify(input.oneTimePrekeys) : null,
      ],
    );
  },

  async getLatestKeyBundlesForUsers(userIds: string[]): Promise<DeviceKeyBundleDto[]> {
    if (userIds.length === 0) return [];
    const placeholders = userIds.map(() => '?').join(',');
    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT user_id, device_id, identity_public_key, signed_prekey_id,
              signed_prekey_public, signed_prekey_signature, updated_at
       FROM user_device_keys
       WHERE user_id IN (${placeholders})
       ORDER BY updated_at DESC`,
      userIds,
    );

    const seen = new Set<string>();
    const bundles: DeviceKeyBundleDto[] = [];
    for (const r of rows) {
      const uid = String(r.user_id);
      if (seen.has(uid)) continue;
      seen.add(uid);
      bundles.push({
        userId: uid,
        deviceId: String(r.device_id),
        identityPublicKey: String(r.identity_public_key),
        signedPrekeyId: Number(r.signed_prekey_id),
        signedPrekeyPublic: String(r.signed_prekey_public),
        signedPrekeySignature: String(r.signed_prekey_signature),
        updatedAt: new Date(String(r.updated_at)).toISOString(),
      });
    }
    return bundles;
  },

  // --------------------------------------------------------------------------
  // CONVERSATIONS
  // --------------------------------------------------------------------------
  async isParticipant(conversationId: string, userId: string): Promise<boolean> {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ? LIMIT 1`,
      [conversationId, userId],
    );
    return rows.length > 0;
  },

  async findDirectConversation(userA: string, userB: string): Promise<string | null> {
    const [rows] = await pool.execute<(RowDataPacket & { id: string })[]>(
      `SELECT c.id
       FROM conversations c
       INNER JOIN conversation_participants cp1 ON cp1.conversation_id = c.id AND cp1.user_id = ?
       INNER JOIN conversation_participants cp2 ON cp2.conversation_id = c.id AND cp2.user_id = ?
       WHERE c.type = 'direct'
       LIMIT 1`,
      [userA, userB],
    );
    return rows[0]?.id ?? null;
  },

  async createConversation(input: {
    type: 'direct' | 'group';
    title?: string | null;
    createdBy: string;
    participantIds: string[];
    disappearingTtlSec?: number | null;
  }): Promise<string> {
    const id = newUuid();
    const uniqueParticipants = Array.from(new Set([input.createdBy, ...input.participantIds]));
    const conn: PoolConnection = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute(
        `INSERT INTO conversations (id, type, title, created_by, disappearing_ttl_sec)
         VALUES (?, ?, ?, ?, ?)`,
        [id, input.type, input.title ?? null, input.createdBy, input.disappearingTtlSec ?? null],
      );
      for (const uid of uniqueParticipants) {
        await conn.execute(
          `INSERT INTO conversation_participants (conversation_id, user_id, role)
           VALUES (?, ?, ?)`,
          [id, uid, uid === input.createdBy ? 'admin' : 'member'],
        );
      }
      await conn.commit();
      return id;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async listConversationsForUser(userId: string): Promise<ConversationDto[]> {
    const [convs] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT c.id, c.type, c.title, c.disappearing_ttl_sec, c.updated_at,
              (SELECT COUNT(*) FROM messages m
               WHERE m.conversation_id = c.id
                 AND m.sender_id <> ?
                 AND m.deleted_at IS NULL
                 AND (m.expires_at IS NULL OR m.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
                 AND (cp.last_read_at IS NULL OR m.created_at > cp.last_read_at)
              ) AS unread_count
       FROM conversations c
       INNER JOIN conversation_participants cp ON cp.conversation_id = c.id AND cp.user_id = ?
       ORDER BY c.updated_at DESC`,
      [userId, userId],
    );

    if (convs.length === 0) return [];
    const convIds = convs.map((c) => String(c.id));
    const placeholders = convIds.map(() => '?').join(',');

    const [parts] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT cp.conversation_id, cp.user_id, cp.role, cp.last_read_at,
              p.username, p.display_name, p.avatar_url
       FROM conversation_participants cp
       INNER JOIN user_profiles p ON p.user_id = cp.user_id
       WHERE cp.conversation_id IN (${placeholders})`,
      convIds,
    );

    const partsByConv = new Map<string, ConversationParticipantDto[]>();
    for (const row of parts) {
      const cid = String(row.conversation_id);
      const list = partsByConv.get(cid) ?? [];
      list.push({
        userId: String(row.user_id),
        username: String(row.username),
        displayName: String(row.display_name),
        avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
        role: row.role as 'admin' | 'member',
        lastReadAt: row.last_read_at ? new Date(String(row.last_read_at)).toISOString() : null,
      });
      partsByConv.set(cid, list);
    }

    return convs.map((c) => ({
      id: String(c.id),
      type: c.type as 'direct' | 'group',
      title: c.title ? String(c.title) : null,
      disappearingTtlSec: c.disappearing_ttl_sec ? Number(c.disappearing_ttl_sec) : null,
      updatedAt: new Date(String(c.updated_at)).toISOString(),
      unreadCount: Number(c.unread_count ?? 0),
      participants: partsByConv.get(String(c.id)) ?? [],
    }));
  },

  async findConversationById(conversationId: string): Promise<RowDataPacket | null> {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM conversations WHERE id = ? LIMIT 1`,
      [conversationId],
    );
    return rows[0] ?? null;
  },

  async updateConversationSettings(
    conversationId: string,
    patch: { title?: string; disappearingTtlSec?: number | null },
  ): Promise<void> {
    const fields: string[] = [];
    const values: (string | number | null)[] = [];

    if (patch.title !== undefined) {
      fields.push('title = ?');
      values.push(patch.title);
    }
    if (patch.disappearingTtlSec !== undefined) {
      fields.push('disappearing_ttl_sec = ?');
      values.push(patch.disappearingTtlSec);
    }
    if (fields.length === 0) return;

    values.push(conversationId);
    await pool.execute(`UPDATE conversations SET ${fields.join(', ')} WHERE id = ?`, values);
  },

  async markConversationRead(conversationId: string, userId: string): Promise<void> {
    await pool.execute(
      `UPDATE conversation_participants SET last_read_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE conversation_id = ? AND user_id = ?`,
      [conversationId, userId],
    );
  },

  // --------------------------------------------------------------------------
  // MESSAGES, ATTACHMENTS & REACTIONS
  // --------------------------------------------------------------------------
  async createMessage(input: {
    conversationId: string;
    senderId: string;
    messageType: 'text' | 'image' | 'video' | 'link' | 'media_share';
    ciphertext: string;
    encryptionHeader?: Record<string, unknown> | null;
    isE2ee: boolean;
    sharedLinkUrl?: string | null;
    expiresAt?: Date | null;
    attachmentIds?: string[];
  }): Promise<string> {
    const id = newUuid();
    const conn: PoolConnection = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute(
        `INSERT INTO messages
           (id, conversation_id, sender_id, message_type, ciphertext, encryption_header, is_e2ee, shared_link_url, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          input.conversationId,
          input.senderId,
          input.messageType,
          input.ciphertext,
          input.encryptionHeader ? JSON.stringify(input.encryptionHeader) : null,
          input.isE2ee ? 1 : 0,
          input.sharedLinkUrl ?? null,
          input.expiresAt ?? null,
        ],
      );

      if (input.attachmentIds && input.attachmentIds.length > 0) {
        const placeholders = input.attachmentIds.map(() => '?').join(',');
        await conn.execute(
          `UPDATE message_attachments SET message_id = ? WHERE id IN (${placeholders})`,
          [id, ...input.attachmentIds],
        );
      }

      await conn.execute(`UPDATE conversations SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`, [
        input.conversationId,
      ]);
      await conn.commit();
      return id;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async listMessages(conversationId: string, limit = 50): Promise<MessageDto[]> {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT m.*, p.username AS sender_username, p.display_name AS sender_display_name
       FROM messages m
       INNER JOIN user_profiles p ON p.user_id = m.sender_id
       WHERE m.conversation_id = ?
         AND m.deleted_at IS NULL
         AND (m.expires_at IS NULL OR m.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
       ORDER BY m.created_at DESC
       LIMIT ${safeLimit}`,
      [conversationId],
    );

    if (rows.length === 0) return [];
    const ordered = [...rows].reverse();
    const messageIds = ordered.map((r) => String(r.id));
    const placeholders = messageIds.map(() => '?').join(',');

    const [attRows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT id, message_id, media_kind, mime_type, byte_size, encrypted_key_iv_json
       FROM message_attachments
       WHERE message_id IN (${placeholders})`,
      messageIds,
    );

    const [reactRows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT message_id, user_id, emoji
       FROM message_reactions
       WHERE message_id IN (${placeholders})`,
      messageIds,
    );

    const attMap = new Map<string, MessageAttachmentDto[]>();
    for (const a of attRows) {
      const mid = String(a.message_id);
      const list = attMap.get(mid) ?? [];
      list.push({
        id: String(a.id),
        mediaKind: a.media_kind as 'image' | 'video',
        mimeType: String(a.mime_type),
        byteSize: Number(a.byte_size),
        encryptedKeyIvJson: a.encrypted_key_iv_json ? String(a.encrypted_key_iv_json) : null,
      });
      attMap.set(mid, list);
    }

    const reactMap = new Map<string, Map<string, string[]>>();
    for (const rr of reactRows) {
      const mid = String(rr.message_id);
      const emoji = String(rr.emoji);
      const uid = String(rr.user_id);
      const byEmoji = reactMap.get(mid) ?? new Map<string, string[]>();
      const users = byEmoji.get(emoji) ?? [];
      users.push(uid);
      byEmoji.set(emoji, users);
      reactMap.set(mid, byEmoji);
    }

    return ordered.map((r) => {
      const id = String(r.id);
      let header: Record<string, unknown> | null = null;
      if (r.encryption_header) {
        header =
          typeof r.encryption_header === 'string'
            ? (JSON.parse(r.encryption_header) as Record<string, unknown>)
            : (r.encryption_header as Record<string, unknown>);
      }
      const emojiMap = reactMap.get(id);
      const reactions: MessageReactionDto[] = emojiMap
        ? Array.from(emojiMap.entries()).map(([emoji, userIds]) => ({ emoji, userIds }))
        : [];

      return {
        id,
        conversationId: String(r.conversation_id),
        senderId: String(r.sender_id),
        senderUsername: String(r.sender_username),
        senderDisplayName: String(r.sender_display_name),
        messageType: r.message_type as MessageDto['messageType'],
        ciphertext: String(r.ciphertext),
        encryptionHeader: header,
        isE2ee: Boolean(r.is_e2ee),
        sharedLinkUrl: r.shared_link_url ? String(r.shared_link_url) : null,
        expiresAt: r.expires_at ? new Date(String(r.expires_at)).toISOString() : null,
        createdAt: new Date(String(r.created_at)).toISOString(),
        attachments: attMap.get(id) ?? [],
        reactions,
      };
    });
  },

  async findMessageById(messageId: string): Promise<RowDataPacket | null> {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM messages WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
      [messageId],
    );
    return rows[0] ?? null;
  },

  async softDeleteMessage(messageId: string, senderId: string): Promise<boolean> {
    const [result] = await pool.execute(
      `UPDATE messages SET deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND sender_id = ? AND deleted_at IS NULL`,
      [messageId, senderId],
    );
    return (result as { affectedRows: number }).affectedRows > 0;
  },

  async toggleReaction(messageId: string, userId: string, emoji: string): Promise<boolean> {
    const [existing] = await pool.execute<RowDataPacket[]>(
      `SELECT 1 FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ? LIMIT 1`,
      [messageId, userId, emoji],
    );
    if (existing.length > 0) {
      await pool.execute(
        `DELETE FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?`,
        [messageId, userId, emoji],
      );
      return false;
    }
    await pool.execute(
      `INSERT INTO message_reactions (message_id, user_id, emoji) VALUES (?, ?, ?)`,
      [messageId, userId, emoji],
    );
    return true;
  },

  async listSharedMedia(
    conversationId: string,
    mediaType: 'image' | 'video' | 'link',
  ): Promise<Record<string, unknown>[]> {
    if (mediaType === 'link') {
      const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
        `SELECT id, sender_id, shared_link_url, created_at
         FROM messages
         WHERE conversation_id = ?
           AND deleted_at IS NULL
           AND (expires_at IS NULL OR expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           AND shared_link_url IS NOT NULL
         ORDER BY created_at DESC`,
        [conversationId],
      );
      return rows.map((r) => ({
        messageId: String(r.id),
        senderId: String(r.sender_id),
        url: String(r.shared_link_url),
        createdAt: new Date(String(r.created_at)).toISOString(),
      }));
    }

    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT ma.id, ma.message_id, ma.media_kind, ma.mime_type, ma.byte_size, ma.encrypted_key_iv_json, ma.created_at,
              m.sender_id, m.is_e2ee, m.encryption_header
       FROM message_attachments ma
       INNER JOIN messages m ON m.id = ma.message_id
       WHERE m.conversation_id = ?
         AND m.deleted_at IS NULL
         AND (m.expires_at IS NULL OR m.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
         AND ma.media_kind = ?
       ORDER BY ma.created_at DESC`,
      [conversationId, mediaType],
    );

    return rows.map((r) => ({
      attachmentId: String(r.id),
      messageId: String(r.message_id),
      senderId: String(r.sender_id),
      mediaKind: String(r.media_kind),
      mimeType: String(r.mime_type),
      byteSize: Number(r.byte_size),
      isE2ee: Boolean(r.is_e2ee),
      encryptedKeyIvJson: r.encrypted_key_iv_json ? String(r.encrypted_key_iv_json) : null,
      createdAt: new Date(String(r.created_at)).toISOString(),
    }));
  },

  async createPendingAttachment(input: {
    id: string;
    messageId: string;
    mediaKind: 'image' | 'video';
    storageKey: string;
    mimeType: string;
    byteSize: number;
    encryptedKeyIvJson?: string | null;
  }): Promise<void> {
    await pool.execute(
      `INSERT INTO message_attachments (id, message_id, media_kind, storage_key, mime_type, byte_size, encrypted_key_iv_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        input.id,
        input.messageId,
        input.mediaKind,
        input.storageKey,
        input.mimeType,
        input.byteSize,
        input.encryptedKeyIvJson ?? null,
      ],
    );
  },

  async findAttachmentWithConversation(attachmentId: string): Promise<
    | (RowDataPacket & {
        id: string;
        storage_key: string;
        mime_type: string;
        conversation_id: string;
      })
    | null
  > {
    const [rows] = await pool.execute<
      (RowDataPacket & {
        id: string;
        storage_key: string;
        mime_type: string;
        conversation_id: string;
      })[]
    >(
      `SELECT ma.id, ma.storage_key, ma.mime_type, m.conversation_id
       FROM message_attachments ma
       INNER JOIN messages m ON m.id = ma.message_id
       WHERE ma.id = ? AND m.deleted_at IS NULL
       LIMIT 1`,
      [attachmentId],
    );
    return rows[0] ?? null;
  },
};
