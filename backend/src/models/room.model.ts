import { pool, type PoolConnection, type RowDataPacket } from '../config/database.js';
import { newUuid } from '../utils/crypto.js';

export interface RoomParticipantDto {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: 'host' | 'cohost' | 'viewer';
  joinedAt: string;
}

export interface RoomMediaDto {
  kind: 'movie' | 'video';
  id: string;
  title: string;
  description?: string | null;
  genreOrCategory?: string | null;
  streamUrl: string;
  thumbnailUrl: string;
  durationSec: number;
}

export interface WatchRoomDto {
  id: string;
  roomCode: string;
  name: string;
  hostUserId: string;
  isPrivate: boolean;
  hostOnlyControls: boolean;
  isPlaying: boolean;
  currentTimeSec: number;
  stateUpdatedAt: string;
  sharedWebsiteUrl: string | null;
  media: RoomMediaDto | null;
  participants: RoomParticipantDto[];
  createdAt: string;
}

export interface RoomMessageReactionDto {
  emoji: string;
  userIds: string[];
}

export interface RoomMessageDto {
  id: string;
  roomId: string;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  content: string;
  sharedUrl: string | null;
  createdAt: string;
  reactions?: RoomMessageReactionDto[];
}

export const roomModel = {
  async createRoom(input: {
    roomCode: string;
    name: string;
    hostUserId: string;
    movieId?: string | null;
    videoId?: string | null;
    sharedWebsiteUrl?: string | null;
    isPrivate: boolean;
    hostOnlyControls: boolean;
  }): Promise<string> {
    const id = newUuid();
    const conn: PoolConnection = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute(
        `INSERT INTO watch_rooms
           (id, room_code, name, host_user_id, movie_id, video_id, shared_website_url, is_private, host_only_controls)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          input.roomCode,
          input.name,
          input.hostUserId,
          input.movieId ?? null,
          input.videoId ?? null,
          input.sharedWebsiteUrl ?? null,
          input.isPrivate ? 1 : 0,
          input.hostOnlyControls ? 1 : 0,
        ],
      );
      await conn.execute(
        `INSERT INTO room_participants (room_id, user_id, role) VALUES (?, ?, 'host')`,
        [id, input.hostUserId],
      );
      await conn.commit();
      return id;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async findByCode(roomCode: string): Promise<WatchRoomDto | null> {
    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT r.*,
              m.id AS m_id, m.title AS m_title, m.description AS m_desc, m.genre AS m_genre, m.stream_url AS m_stream, m.thumbnail_url AS m_thumb, m.duration_sec AS m_dur,
              v.id AS v_id, v.title AS v_title, v.description AS v_desc, v.category AS v_cat, v.stream_url AS v_stream, v.thumbnail_url AS v_thumb, v.duration_sec AS v_dur
       FROM watch_rooms r
       LEFT JOIN movies m ON m.id = r.movie_id
       LEFT JOIN videos v ON v.id = r.video_id
       WHERE r.room_code = ? AND r.ended_at IS NULL
       LIMIT 1`,
      [roomCode.toUpperCase()],
    );
    const r = rows[0];
    if (!r) return null;
    return this.hydrateRoom(r);
  },

  async findById(roomId: string): Promise<WatchRoomDto | null> {
    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT r.*,
              m.id AS m_id, m.title AS m_title, m.description AS m_desc, m.genre AS m_genre, m.stream_url AS m_stream, m.thumbnail_url AS m_thumb, m.duration_sec AS m_dur,
              v.id AS v_id, v.title AS v_title, v.description AS v_desc, v.category AS v_cat, v.stream_url AS v_stream, v.thumbnail_url AS v_thumb, v.duration_sec AS v_dur
       FROM watch_rooms r
       LEFT JOIN movies m ON m.id = r.movie_id
       LEFT JOIN videos v ON v.id = r.video_id
       WHERE r.id = ? AND r.ended_at IS NULL
       LIMIT 1`,
      [roomId],
    );
    const r = rows[0];
    if (!r) return null;
    return this.hydrateRoom(r);
  },

  async hydrateRoom(r: RowDataPacket & Record<string, unknown>): Promise<WatchRoomDto> {
    const roomId = String(r.id);
    const [partRows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT rp.user_id, rp.role, rp.joined_at, p.username, p.display_name, p.avatar_url
       FROM room_participants rp
       INNER JOIN user_profiles p ON p.user_id = rp.user_id
       WHERE rp.room_id = ? AND rp.left_at IS NULL
       ORDER BY CASE rp.role WHEN 'host' THEN 1 WHEN 'cohost' THEN 2 ELSE 3 END, rp.joined_at ASC`,
      [roomId],
    );

    let media: RoomMediaDto | null = null;
    if (r.m_id) {
      media = {
        kind: 'movie',
        id: String(r.m_id),
        title: String(r.m_title),
        description: r.m_desc ? String(r.m_desc) : null,
        genreOrCategory: r.m_genre ? String(r.m_genre) : null,
        streamUrl: String(r.m_stream),
        thumbnailUrl: String(r.m_thumb),
        durationSec: Number(r.m_dur),
      };
    } else if (r.v_id) {
      media = {
        kind: 'video',
        id: String(r.v_id),
        title: String(r.v_title),
        description: r.v_desc ? String(r.v_desc) : null,
        genreOrCategory: r.v_cat ? String(r.v_cat) : null,
        streamUrl: String(r.v_stream),
        thumbnailUrl: String(r.v_thumb),
        durationSec: Number(r.v_dur),
      };
    }

    return {
      id: roomId,
      roomCode: String(r.room_code),
      name: String(r.name),
      hostUserId: String(r.host_user_id),
      isPrivate: Boolean(r.is_private),
      hostOnlyControls: Boolean(r.host_only_controls),
      isPlaying: Boolean(r.is_playing),
      currentTimeSec: Number(r.current_time_sec),
      stateUpdatedAt: new Date(String(r.state_updated_at)).toISOString(),
      sharedWebsiteUrl: r.shared_website_url ? String(r.shared_website_url) : null,
      media,
      participants: partRows.map((p) => ({
        userId: String(p.user_id),
        username: String(p.username),
        displayName: String(p.display_name),
        avatarUrl: p.avatar_url ? String(p.avatar_url) : null,
        role: p.role as RoomParticipantDto['role'],
        joinedAt: new Date(String(p.joined_at)).toISOString(),
      })),
      createdAt: new Date(String(r.created_at)).toISOString(),
    };
  },

  async listRecentRoomsForUser(userId: string): Promise<WatchRoomDto[]> {
    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT r.*,
              m.id AS m_id, m.title AS m_title, m.stream_url AS m_stream, m.thumbnail_url AS m_thumb, m.duration_sec AS m_dur,
              v.id AS v_id, v.title AS v_title, v.stream_url AS v_stream, v.thumbnail_url AS v_thumb, v.duration_sec AS v_dur
       FROM watch_rooms r
       INNER JOIN room_participants rp ON rp.room_id = r.id AND rp.user_id = ?
       LEFT JOIN movies m ON m.id = r.movie_id
       LEFT JOIN videos v ON v.id = r.video_id
       WHERE r.ended_at IS NULL
       ORDER BY r.created_at DESC
       LIMIT 10`,
      [userId],
    );
    return Promise.all(rows.map((r) => this.hydrateRoom(r)));
  },

  async isActiveParticipant(roomId: string, userId: string): Promise<boolean> {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT 1 FROM room_participants WHERE room_id = ? AND user_id = ? AND left_at IS NULL LIMIT 1`,
      [roomId, userId],
    );
    return rows.length > 0;
  },

  async addOrRejoinParticipant(
    roomId: string,
    userId: string,
    role: 'host' | 'cohost' | 'viewer' = 'viewer',
  ): Promise<void> {
    await pool.execute(
      `INSERT INTO room_participants (room_id, user_id, role, joined_at, left_at)
       VALUES (?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL)
       ON CONFLICT(room_id, user_id) DO UPDATE SET left_at = NULL, joined_at = excluded.joined_at`,
      [roomId, userId, role],
    );
  },

  async markParticipantLeft(roomId: string, userId: string): Promise<void> {
    await pool.execute(
      `UPDATE room_participants SET left_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE room_id = ? AND user_id = ?`,
      [roomId, userId],
    );
  },

  async updatePlaybackState(
    roomId: string,
    isPlaying: boolean,
    currentTimeSec: number,
  ): Promise<void> {
    await pool.execute(
      `UPDATE watch_rooms
       SET is_playing = ?, current_time_sec = ?, state_updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
      [isPlaying ? 1 : 0, Math.max(0, currentTimeSec), roomId],
    );
  },

  async updateMediaSource(
    roomId: string,
    patch: { movieId?: string | null; videoId?: string | null; sharedWebsiteUrl?: string | null },
  ): Promise<void> {
    await pool.execute(
      `UPDATE watch_rooms
       SET movie_id = ?, video_id = ?, shared_website_url = ?, is_playing = 0, current_time_sec = 0, state_updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`,
      [patch.movieId ?? null, patch.videoId ?? null, patch.sharedWebsiteUrl ?? null, roomId],
    );
  },

  async updatePermissions(roomId: string, hostOnlyControls: boolean): Promise<void> {
    await pool.execute(`UPDATE watch_rooms SET host_only_controls = ? WHERE id = ?`, [
      hostOnlyControls ? 1 : 0,
      roomId,
    ]);
  },

  async endRoom(roomId: string): Promise<void> {
    await pool.execute(
      `UPDATE watch_rooms SET ended_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), is_playing = 0 WHERE id = ?`,
      [roomId],
    );
  },

  async createRoomMessage(input: {
    roomId: string;
    userId: string;
    content: string;
    sharedUrl?: string | null;
  }): Promise<RoomMessageDto> {
    const id = newUuid();
    await pool.execute(
      `INSERT INTO room_messages (id, room_id, user_id, content, shared_url) VALUES (?, ?, ?, ?, ?)`,
      [id, input.roomId, input.userId, input.content, input.sharedUrl ?? null],
    );

    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT rm.*, p.username, p.display_name, p.avatar_url
       FROM room_messages rm
       INNER JOIN user_profiles p ON p.user_id = rm.user_id
       WHERE rm.id = ? LIMIT 1`,
      [id],
    );
    const r = rows[0];
    return {
      id: String(r.id),
      roomId: String(r.room_id),
      userId: String(r.user_id),
      username: String(r.username),
      displayName: String(r.display_name),
      avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
      content: String(r.content),
      sharedUrl: r.shared_url ? String(r.shared_url) : null,
      createdAt: new Date(String(r.created_at)).toISOString(),
      reactions: [],
    };
  },

  async listRoomMessages(roomId: string, limit = 50): Promise<RoomMessageDto[]> {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT rm.*, p.username, p.display_name, p.avatar_url
       FROM room_messages rm
       INNER JOIN user_profiles p ON p.user_id = rm.user_id
       WHERE rm.room_id = ?
       ORDER BY rm.created_at DESC
       LIMIT ${safeLimit}`,
      [roomId],
    );
    if (rows.length === 0) return [];
    const ordered = [...rows].reverse();
    const ids = ordered.map((r) => String(r.id));
    const placeholders = ids.map(() => '?').join(',');
    const [reactRows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT message_id, user_id, emoji FROM room_message_reactions WHERE message_id IN (${placeholders})`,
      ids,
    );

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
      const emojiMap = reactMap.get(id);
      const reactions: RoomMessageReactionDto[] = emojiMap
        ? Array.from(emojiMap.entries()).map(([emoji, userIds]) => ({ emoji, userIds }))
        : [];
      return {
        id,
        roomId: String(r.room_id),
        userId: String(r.user_id),
        username: String(r.username),
        displayName: String(r.display_name),
        avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
        content: String(r.content),
        sharedUrl: r.shared_url ? String(r.shared_url) : null,
        createdAt: new Date(String(r.created_at)).toISOString(),
        reactions,
      };
    });
  },

  async findRoomMessageById(messageId: string): Promise<RowDataPacket | null> {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM room_messages WHERE id = ? LIMIT 1`,
      [messageId],
    );
    return rows[0] ?? null;
  },

  async toggleRoomReaction(messageId: string, userId: string, emoji: string): Promise<boolean> {
    const [existing] = await pool.execute<RowDataPacket[]>(
      `SELECT 1 FROM room_message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ? LIMIT 1`,
      [messageId, userId, emoji],
    );
    if (existing.length > 0) {
      await pool.execute(
        `DELETE FROM room_message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?`,
        [messageId, userId, emoji],
      );
      return false;
    }
    await pool.execute(
      `INSERT INTO room_message_reactions (message_id, user_id, emoji) VALUES (?, ?, ?)`,
      [messageId, userId, emoji],
    );
    return true;
  },

  async createInviteNotifications(
    roomId: string,
    roomCode: string,
    roomName: string,
    inviterId: string,
    friendIds: string[],
  ): Promise<void> {
    for (const friendId of friendIds) {
      await pool.execute(
        `INSERT INTO notifications (id, user_id, type, title, body, payload_json)
         VALUES (?, ?, 'room_invite', ?, ?, ?)`,
        [
          newUuid(),
          friendId,
          'Watch Room Invitation',
          `You were invited to join "${roomName}" (${roomCode})`,
          JSON.stringify({ roomId, roomCode, inviterId }),
        ],
      );
    }
  },
};
