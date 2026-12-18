import { pool, type PoolConnection, type RowDataPacket } from '../config/database.js';
import { newUuid } from '../utils/crypto.js';

export type CallType =
  | 'direct_audio'
  | 'direct_video'
  | 'group_audio'
  | 'group_video'
  | 'watch_room';

export type CallStatus = 'ringing' | 'active' | 'ended' | 'missed' | 'declined';

export interface CallParticipantDto {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  joinedAt: string | null;
  leftAt: string | null;
}

export interface CallDto {
  id: string;
  callType: CallType;
  livekitRoomName: string;
  initiatorId: string;
  watchRoomId: string | null;
  status: CallStatus;
  startedAt: string;
  endedAt: string | null;
  durationSec: number | null;
  participants: CallParticipantDto[];
}

export const callModel = {
  async createCall(input: {
    id?: string;
    callType: CallType;
    livekitRoomName: string;
    initiatorId: string;
    watchRoomId?: string | null;
    status?: CallStatus;
    participantIds: string[];
  }): Promise<string> {
    const id = input.id ?? newUuid();
    const uniqueParticipants = Array.from(new Set([input.initiatorId, ...input.participantIds]));
    const conn: PoolConnection = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute(
        `INSERT INTO call_history (id, call_type, livekit_room_name, initiator_id, watch_room_id, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          id,
          input.callType,
          input.livekitRoomName,
          input.initiatorId,
          input.watchRoomId ?? null,
          input.status ?? 'ringing',
        ],
      );
      for (const uid of uniqueParticipants) {
        await conn.execute(
          `INSERT INTO call_participants (call_id, user_id, joined_at) VALUES (?, ?, ?)`,
          [id, uid, uid === input.initiatorId ? new Date() : null],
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

  async findById(callId: string): Promise<CallDto | null> {
    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT * FROM call_history WHERE id = ? LIMIT 1`,
      [callId],
    );
    const r = rows[0];
    if (!r) return null;

    const [parts] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT cp.user_id, cp.joined_at, cp.left_at, p.username, p.display_name, p.avatar_url
       FROM call_participants cp
       INNER JOIN user_profiles p ON p.user_id = cp.user_id
       WHERE cp.call_id = ?`,
      [callId],
    );

    return {
      id: String(r.id),
      callType: r.call_type as CallType,
      livekitRoomName: String(r.livekit_room_name),
      initiatorId: String(r.initiator_id),
      watchRoomId: r.watch_room_id ? String(r.watch_room_id) : null,
      status: r.status as CallStatus,
      startedAt: new Date(String(r.started_at)).toISOString(),
      endedAt: r.ended_at ? new Date(String(r.ended_at)).toISOString() : null,
      durationSec: r.duration_sec !== null && r.duration_sec !== undefined ? Number(r.duration_sec) : null,
      participants: parts.map((p) => ({
        userId: String(p.user_id),
        username: String(p.username),
        displayName: String(p.display_name),
        avatarUrl: p.avatar_url ? String(p.avatar_url) : null,
        joinedAt: p.joined_at ? new Date(String(p.joined_at)).toISOString() : null,
        leftAt: p.left_at ? new Date(String(p.left_at)).toISOString() : null,
      })),
    };
  },

  async isParticipant(callId: string, userId: string): Promise<boolean> {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT 1 FROM call_participants WHERE call_id = ? AND user_id = ? LIMIT 1`,
      [callId, userId],
    );
    return rows.length > 0;
  },

  async markParticipantJoined(callId: string, userId: string): Promise<void> {
    await pool.execute(
      `INSERT INTO call_participants (call_id, user_id, joined_at, left_at)
       VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL)
       ON CONFLICT(call_id, user_id) DO UPDATE SET joined_at = COALESCE(call_participants.joined_at, excluded.joined_at), left_at = NULL`,
      [callId, userId],
    );
  },

  async updateStatus(
    callId: string,
    status: CallStatus,
    durationSec?: number | null,
  ): Promise<void> {
    if (status === 'ended' || status === 'declined' || status === 'missed') {
      await pool.execute(
        `UPDATE call_history SET status = ?, ended_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), duration_sec = ? WHERE id = ?`,
        [status, durationSec ?? null, callId],
      );
      return;
    }
    await pool.execute(`UPDATE call_history SET status = ? WHERE id = ?`, [status, callId]);
  },

  async findActiveWatchRoomCall(watchRoomId: string): Promise<CallDto | null> {
    const [rows] = await pool.execute<(RowDataPacket & { id: string })[]>(
      `SELECT id FROM call_history
       WHERE watch_room_id = ? AND status IN ('ringing', 'active')
       ORDER BY started_at DESC
       LIMIT 1`,
      [watchRoomId],
    );
    if (!rows[0]?.id) return null;
    return this.findById(rows[0].id);
  },

  async listHistoryForUser(userId: string): Promise<CallDto[]> {
    const [rows] = await pool.execute<(RowDataPacket & { id: string })[]>(
      `SELECT ch.id
       FROM call_history ch
       INNER JOIN call_participants cp ON cp.call_id = ch.id AND cp.user_id = ?
       ORDER BY ch.started_at DESC
       LIMIT 25`,
      [userId],
    );
    const results: CallDto[] = [];
    for (const row of rows) {
      const call = await this.findById(row.id);
      if (call) results.push(call);
    }
    return results;
  },
};
