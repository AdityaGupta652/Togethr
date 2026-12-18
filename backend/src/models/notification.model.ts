import { pool, type RowDataPacket } from '../config/database.js';
import { newUuid } from '../utils/crypto.js';

export interface NotificationDto {
  id: string;
  type: 'friend_request' | 'room_invite' | 'incoming_call' | 'message' | 'system';
  title: string;
  body: string;
  payload: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
}

export interface PushSubscriptionRecord {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export const notificationModel = {
  async listForUser(userId: string, limit = 30): Promise<NotificationDto[]> {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT id, type, title, body, payload_json, is_read, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ${safeLimit}`,
      [userId],
    );

    return rows.map((r) => {
      let payload: Record<string, unknown> | null = null;
      if (r.payload_json) {
        payload =
          typeof r.payload_json === 'string'
            ? (JSON.parse(r.payload_json) as Record<string, unknown>)
            : (r.payload_json as Record<string, unknown>);
      }
      return {
        id: String(r.id),
        type: r.type as NotificationDto['type'],
        title: String(r.title),
        body: String(r.body),
        payload,
        isRead: Boolean(r.is_read),
        createdAt: new Date(String(r.created_at)).toISOString(),
      };
    });
  },

  async markRead(userId: string, notificationId: string): Promise<boolean> {
    const [result] = await pool.execute(
      `UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`,
      [notificationId, userId],
    );
    return (result as { affectedRows: number }).affectedRows > 0;
  },

  async markAllRead(userId: string): Promise<void> {
    await pool.execute(`UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0`, [
      userId,
    ]);
  },

  async savePushSubscription(input: {
    userId: string;
    endpoint: string;
    p256dh: string;
    auth: string;
  }): Promise<void> {
    await pool.execute(
      `INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`,
      [newUuid(), input.userId, input.endpoint, input.p256dh, input.auth],
    );
  },

  async deletePushSubscription(userId: string, endpoint: string): Promise<void> {
    await pool.execute(`DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?`, [
      userId,
      endpoint,
    ]);
  },

  async listPushSubscriptions(userId: string): Promise<PushSubscriptionRecord[]> {
    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?`,
      [userId],
    );
    return rows.map((r) => ({
      id: String(r.id),
      endpoint: String(r.endpoint),
      p256dh: String(r.p256dh),
      auth: String(r.auth),
    }));
  },
};
