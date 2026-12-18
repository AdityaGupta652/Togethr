import { pool, type RowDataPacket } from '../config/database.js';
import { newUuid } from '../utils/crypto.js';

export interface SessionRow {
  id: string;
  user_id: string;
  refresh_token_hash: string;
  device_label: string | null;
  user_agent: string | null;
  ip_address: string | null;
  expires_at: Date;
  revoked_at: Date | null;
  last_used_at: Date;
  created_at: Date;
}

export interface TokenRecordRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date;
  used_at: Date | null;
}

export const sessionModel = {
  async createSession(input: {
    id?: string;
    userId: string;
    refreshTokenHash: string;
    deviceLabel?: string | null;
    userAgent?: string | null;
    ipAddress?: string | null;
    expiresAt: Date;
  }): Promise<string> {
    const id = input.id ?? newUuid();
    await pool.execute(
      `INSERT INTO user_sessions (id, user_id, refresh_token_hash, device_label, user_agent, ip_address, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.userId,
        input.refreshTokenHash,
        input.deviceLabel ?? null,
        input.userAgent ?? null,
        input.ipAddress ?? null,
        input.expiresAt,
      ],
    );
    return id;
  },

  async findActiveById(sessionId: string): Promise<SessionRow | null> {
    const [rows] = await pool.execute<(SessionRow & RowDataPacket)[]>(
      `SELECT * FROM user_sessions
       WHERE id = ? AND revoked_at IS NULL AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       LIMIT 1`,
      [sessionId],
    );
    return rows[0] ?? null;
  },

  async rotateRefreshToken(
    sessionId: string,
    newRefreshTokenHash: string,
    newExpiresAt: Date,
  ): Promise<void> {
    await pool.execute(
      `UPDATE user_sessions
       SET refresh_token_hash = ?, expires_at = ?, last_used_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ? AND revoked_at IS NULL`,
      [newRefreshTokenHash, newExpiresAt, sessionId],
    );
  },

  async revokeSession(sessionId: string, userId: string): Promise<boolean> {
    const [result] = await pool.execute(
      `UPDATE user_sessions SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND user_id = ? AND revoked_at IS NULL`,
      [sessionId, userId],
    );
    return (result as { affectedRows: number }).affectedRows > 0;
  },

  async revokeAllUserSessions(userId: string): Promise<void> {
    await pool.execute(
      `UPDATE user_sessions SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE user_id = ? AND revoked_at IS NULL`,
      [userId],
    );
  },

  async listActiveSessions(userId: string): Promise<SessionRow[]> {
    const [rows] = await pool.execute<(SessionRow & RowDataPacket)[]>(
      `SELECT id, user_id, device_label, user_agent, ip_address, expires_at, last_used_at, created_at
       FROM user_sessions
       WHERE user_id = ? AND revoked_at IS NULL AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       ORDER BY last_used_at DESC`,
      [userId],
    );
    return rows;
  },

  async createEmailVerificationToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await pool.execute(
      `INSERT INTO email_verification_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)`,
      [newUuid(), userId, tokenHash, expiresAt],
    );
  },

  async consumeEmailVerificationToken(tokenHash: string): Promise<string | null> {
    const [rows] = await pool.execute<(TokenRecordRow & RowDataPacket)[]>(
      `SELECT * FROM email_verification_tokens
       WHERE token_hash = ? AND used_at IS NULL AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       LIMIT 1`,
      [tokenHash],
    );
    const record = rows[0];
    if (!record) return null;

    await pool.execute(
      `UPDATE email_verification_tokens SET used_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
      [record.id],
    );
    return record.user_id;
  },

  async createPasswordResetToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await pool.execute(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)`,
      [newUuid(), userId, tokenHash, expiresAt],
    );
  },

  async consumePasswordResetToken(tokenHash: string): Promise<string | null> {
    const [rows] = await pool.execute<(TokenRecordRow & RowDataPacket)[]>(
      `SELECT * FROM password_reset_tokens
       WHERE token_hash = ? AND used_at IS NULL AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       LIMIT 1`,
      [tokenHash],
    );
    const record = rows[0];
    if (!record) return null;

    await pool.execute(
      `UPDATE password_reset_tokens SET used_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
      [record.id],
    );
    return record.user_id;
  },
};
