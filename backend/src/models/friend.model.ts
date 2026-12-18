import { pool, type PoolConnection, type RowDataPacket } from '../config/database.js';
import { newUuid } from '../utils/crypto.js';
import type { PrivacyLevel } from './user.model.js';

export interface FriendDto {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  lastSeenAt: string | null;
  privacyOnlineStatus: PrivacyLevel;
}

export interface FriendRequestDto {
  id: string;
  senderId: string;
  receiverId: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  createdAt: string;
  direction: 'incoming' | 'outgoing';
  otherUser: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

export const friendModel = {
  async listFriends(userId: string): Promise<FriendDto[]> {
    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT u.id, p.username, p.display_name, p.avatar_url, p.bio, u.last_seen_at, p.privacy_online_status
       FROM friendships f
       INNER JOIN users u ON u.id = CASE WHEN f.user_one_id = ? THEN f.user_two_id ELSE f.user_one_id END
       INNER JOIN user_profiles p ON p.user_id = u.id
       WHERE (f.user_one_id = ? OR f.user_two_id = ?) AND u.account_status = 'active'
       ORDER BY p.display_name ASC`,
      [userId, userId, userId],
    );

    return rows.map((r) => {
      const privacy = String(r.privacy_online_status) as PrivacyLevel;
      return {
        id: String(r.id),
        username: String(r.username),
        displayName: String(r.display_name),
        avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
        bio: r.bio ? String(r.bio) : null,
        lastSeenAt:
          privacy !== 'nobody' && r.last_seen_at
            ? new Date(String(r.last_seen_at)).toISOString()
            : null,
        privacyOnlineStatus: privacy,
      };
    });
  },

  async listFriendIds(userId: string): Promise<string[]> {
    const [rows] = await pool.execute<(RowDataPacket & { friend_id: string })[]>(
      `SELECT CASE WHEN user_one_id = ? THEN user_two_id ELSE user_one_id END AS friend_id
       FROM friendships
       WHERE user_one_id = ? OR user_two_id = ?`,
      [userId, userId, userId],
    );
    return rows.map((r) => r.friend_id);
  },

  async listPendingRequests(userId: string): Promise<FriendRequestDto[]> {
    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT fr.id, fr.sender_id, fr.receiver_id, fr.status, fr.created_at,
              u.id AS other_id, p.username, p.display_name, p.avatar_url
       FROM friend_requests fr
       INNER JOIN users u ON u.id = CASE WHEN fr.sender_id = ? THEN fr.receiver_id ELSE fr.sender_id END
       INNER JOIN user_profiles p ON p.user_id = u.id
       WHERE (fr.sender_id = ? OR fr.receiver_id = ?) AND fr.status = 'pending'
       ORDER BY fr.created_at DESC`,
      [userId, userId, userId],
    );

    return rows.map((r) => ({
      id: String(r.id),
      senderId: String(r.sender_id),
      receiverId: String(r.receiver_id),
      status: r.status as FriendRequestDto['status'],
      createdAt: new Date(String(r.created_at)).toISOString(),
      direction: String(r.sender_id) === userId ? 'outgoing' : 'incoming',
      otherUser: {
        id: String(r.other_id),
        username: String(r.username),
        displayName: String(r.display_name),
        avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
      },
    }));
  },

  async findPendingBetween(userA: string, userB: string): Promise<RowDataPacket | null> {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM friend_requests
       WHERE status = 'pending'
         AND ((sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?))
       LIMIT 1`,
      [userA, userB, userB, userA],
    );
    return rows[0] ?? null;
  },

  async createRequest(senderId: string, receiverId: string): Promise<string> {
    const id = newUuid();
    await pool.execute(
      `INSERT INTO friend_requests (id, sender_id, receiver_id, status) VALUES (?, ?, ?, 'pending')`,
      [id, senderId, receiverId],
    );
    return id;
  },

  async findRequestById(requestId: string): Promise<RowDataPacket | null> {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM friend_requests WHERE id = ? LIMIT 1`,
      [requestId],
    );
    return rows[0] ?? null;
  },

  async respondToRequest(
    requestId: string,
    status: 'accepted' | 'rejected' | 'cancelled',
    senderId: string,
    receiverId: string,
  ): Promise<void> {
    const conn: PoolConnection = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute(
        `UPDATE friend_requests SET status = ?, responded_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
        [status, requestId],
      );
      if (status === 'accepted') {
        const [one, two] =
          senderId < receiverId ? [senderId, receiverId] : [receiverId, senderId];
        await conn.execute(
          `INSERT OR IGNORE INTO friendships (user_one_id, user_two_id) VALUES (?, ?)`,
          [one, two],
        );
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async removeFriendship(userA: string, userB: string): Promise<boolean> {
    const [one, two] = userA < userB ? [userA, userB] : [userB, userA];
    const [result] = await pool.execute(
      `DELETE FROM friendships WHERE user_one_id = ? AND user_two_id = ?`,
      [one, two],
    );
    return (result as { affectedRows: number }).affectedRows > 0;
  },
};
