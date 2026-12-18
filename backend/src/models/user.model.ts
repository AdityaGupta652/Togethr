import { pool, type PoolConnection, type RowDataPacket } from '../config/database.js';
import { newUuid } from '../utils/crypto.js';

export type PrivacyLevel = 'everyone' | 'friends' | 'nobody';

export interface UserWithProfileRow {
  id: string;
  email: string;
  password_hash: string | null;
  is_email_verified: number;
  email_verified_at: Date | null;
  oauth_provider: 'local' | 'google';
  oauth_provider_id: string | null;
  account_status: 'active' | 'suspended' | 'deleted';
  last_seen_at: Date | null;
  created_at: Date;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  privacy_online_status: PrivacyLevel;
  privacy_watch_history: PrivacyLevel;
  privacy_watchlist: PrivacyLevel;
  allow_friend_requests: number;
}

export interface PublicUserDto {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  lastSeenAt: string | null;
  allowFriendRequests: boolean;
}

export interface AuthenticatedUserDto {
  id: string;
  email: string;
  isEmailVerified: boolean;
  oauthProvider: 'local' | 'google';
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  privacyOnlineStatus: PrivacyLevel;
  privacyWatchHistory: PrivacyLevel;
  privacyWatchlist: PrivacyLevel;
  allowFriendRequests: boolean;
  createdAt: string;
}

export function toAuthenticatedUserDto(row: UserWithProfileRow): AuthenticatedUserDto {
  return {
    id: row.id,
    email: row.email,
    isEmailVerified: Boolean(row.is_email_verified),
    oauthProvider: row.oauth_provider,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    bio: row.bio,
    privacyOnlineStatus: row.privacy_online_status,
    privacyWatchHistory: row.privacy_watch_history,
    privacyWatchlist: row.privacy_watchlist,
    allowFriendRequests: Boolean(row.allow_friend_requests),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

const USER_SELECT_SQL = `
  SELECT
    u.id, u.email, u.password_hash, u.is_email_verified, u.email_verified_at,
    u.oauth_provider, u.oauth_provider_id, u.account_status, u.last_seen_at, u.created_at,
    p.username, p.display_name, p.avatar_url, p.bio,
    p.privacy_online_status, p.privacy_watch_history, p.privacy_watchlist, p.allow_friend_requests
  FROM users u
  INNER JOIN user_profiles p ON p.user_id = u.id
`;

export const userModel = {
  async findByEmail(email: string): Promise<UserWithProfileRow | null> {
    const [rows] = await pool.execute<(UserWithProfileRow & RowDataPacket)[]>(
      `${USER_SELECT_SQL} WHERE u.email = ? AND u.account_status = 'active' LIMIT 1`,
      [email],
    );
    return rows[0] ?? null;
  },

  async findById(userId: string): Promise<UserWithProfileRow | null> {
    const [rows] = await pool.execute<(UserWithProfileRow & RowDataPacket)[]>(
      `${USER_SELECT_SQL} WHERE u.id = ? AND u.account_status = 'active' LIMIT 1`,
      [userId],
    );
    return rows[0] ?? null;
  },

  async findByUsername(username: string): Promise<UserWithProfileRow | null> {
    const [rows] = await pool.execute<(UserWithProfileRow & RowDataPacket)[]>(
      `${USER_SELECT_SQL} WHERE p.username = ? AND u.account_status = 'active' LIMIT 1`,
      [username],
    );
    return rows[0] ?? null;
  },

  async findByOAuth(provider: 'google', providerId: string): Promise<UserWithProfileRow | null> {
    const [rows] = await pool.execute<(UserWithProfileRow & RowDataPacket)[]>(
      `${USER_SELECT_SQL} WHERE u.oauth_provider = ? AND u.oauth_provider_id = ? AND u.account_status = 'active' LIMIT 1`,
      [provider, providerId],
    );
    return rows[0] ?? null;
  },

  async createUserWithProfile(input: {
    email: string;
    passwordHash: string | null;
    username: string;
    displayName: string;
    isEmailVerified: boolean;
    oauthProvider?: 'local' | 'google';
    oauthProviderId?: string | null;
    avatarUrl?: string | null;
  }): Promise<string> {
    const userId = newUuid();
    const conn: PoolConnection = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute(
        `INSERT INTO users (id, email, password_hash, is_email_verified, email_verified_at, oauth_provider, oauth_provider_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          input.email,
          input.passwordHash,
          input.isEmailVerified ? 1 : 0,
          input.isEmailVerified ? new Date() : null,
          input.oauthProvider ?? 'local',
          input.oauthProviderId ?? null,
        ],
      );
      await conn.execute(
        `INSERT INTO user_profiles (user_id, username, display_name, avatar_url)
         VALUES (?, ?, ?, ?)`,
        [userId, input.username, input.displayName, input.avatarUrl ?? null],
      );
      await conn.commit();
      return userId;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async markEmailVerified(userId: string): Promise<void> {
    await pool.execute(
      `UPDATE users SET is_email_verified = 1, email_verified_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
      [userId],
    );
  },

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    await pool.execute(`UPDATE users SET password_hash = ? WHERE id = ?`, [passwordHash, userId]);
  },

  async updateLastSeen(userId: string): Promise<void> {
    await pool.execute(
      `UPDATE users SET last_seen_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
      [userId],
    );
  },

  async updateProfile(
    userId: string,
    patch: {
      username?: string;
      displayName?: string;
      bio?: string | null;
      avatarUrl?: string | null;
    },
  ): Promise<void> {
    const fields: string[] = [];
    const values: (string | number | null)[] = [];

    if (patch.username !== undefined) {
      fields.push('username = ?');
      values.push(patch.username);
    }
    if (patch.displayName !== undefined) {
      fields.push('display_name = ?');
      values.push(patch.displayName);
    }
    if (patch.bio !== undefined) {
      fields.push('bio = ?');
      values.push(patch.bio);
    }
    if (patch.avatarUrl !== undefined) {
      fields.push('avatar_url = ?');
      values.push(patch.avatarUrl);
    }

    if (fields.length === 0) return;
    values.push(userId);
    await pool.execute(`UPDATE user_profiles SET ${fields.join(', ')} WHERE user_id = ?`, values);
  },

  async updatePrivacy(
    userId: string,
    patch: {
      privacyOnlineStatus?: PrivacyLevel;
      privacyWatchHistory?: PrivacyLevel;
      privacyWatchlist?: PrivacyLevel;
      allowFriendRequests?: boolean;
    },
  ): Promise<void> {
    const fields: string[] = [];
    const values: (string | number | null)[] = [];

    if (patch.privacyOnlineStatus !== undefined) {
      fields.push('privacy_online_status = ?');
      values.push(patch.privacyOnlineStatus);
    }
    if (patch.privacyWatchHistory !== undefined) {
      fields.push('privacy_watch_history = ?');
      values.push(patch.privacyWatchHistory);
    }
    if (patch.privacyWatchlist !== undefined) {
      fields.push('privacy_watchlist = ?');
      values.push(patch.privacyWatchlist);
    }
    if (patch.allowFriendRequests !== undefined) {
      fields.push('allow_friend_requests = ?');
      values.push(patch.allowFriendRequests ? 1 : 0);
    }

    if (fields.length === 0) return;
    values.push(userId);
    await pool.execute(`UPDATE user_profiles SET ${fields.join(', ')} WHERE user_id = ?`, values);
  },

  async searchUsers(query: string, excludeUserId?: string): Promise<PublicUserDto[]> {
    const like = `%${query}%`;
    const [rows] = await pool.execute<
      ({
        id: string;
        username: string;
        display_name: string;
        avatar_url: string | null;
        bio: string | null;
        last_seen_at: Date | null;
        privacy_online_status: PrivacyLevel;
        allow_friend_requests: number;
      } & RowDataPacket)[]
    >(
      `SELECT u.id, p.username, p.display_name, p.avatar_url, p.bio, u.last_seen_at,
              p.privacy_online_status, p.allow_friend_requests
       FROM users u
       INNER JOIN user_profiles p ON p.user_id = u.id
       WHERE u.account_status = 'active'
         AND (p.username LIKE ? OR p.display_name LIKE ?)
         ${excludeUserId ? 'AND u.id <> ?' : ''}
       ORDER BY p.display_name ASC
       LIMIT 20`,
      excludeUserId ? [like, like, excludeUserId] : [like, like],
    );

    return rows.map((row) => ({
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      bio: row.bio,
      lastSeenAt:
        row.privacy_online_status === 'everyone' && row.last_seen_at
          ? new Date(row.last_seen_at).toISOString()
          : null,
      allowFriendRequests: Boolean(row.allow_friend_requests),
    }));
  },

  async areFriends(userA: string, userB: string): Promise<boolean> {
    if (userA === userB) return false;
    const [one, two] = userA < userB ? [userA, userB] : [userB, userA];
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT 1 FROM friendships WHERE user_one_id = ? AND user_two_id = ? LIMIT 1`,
      [one, two],
    );
    return rows.length > 0;
  },
};
