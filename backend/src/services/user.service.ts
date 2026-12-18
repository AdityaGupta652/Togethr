import { sessionModel } from '../models/session.model.js';
import {
  toAuthenticatedUserDto,
  userModel,
  type AuthenticatedUserDto,
  type PrivacyLevel,
  type PublicUserDto,
} from '../models/user.model.js';
import { hashPassword, verifyPassword } from '../utils/crypto.js';
import { badRequest, conflict, notFound, unauthorized } from '../utils/errors.js';

export interface SessionSummaryDto {
  id: string;
  deviceLabel: string | null;
  userAgent: string | null;
  ipAddress: string | null;
  lastUsedAt: string;
  createdAt: string;
  isCurrent: boolean;
}

export const userService = {
  async getMe(userId: string): Promise<AuthenticatedUserDto> {
    const user = await userModel.findById(userId);
    if (!user) throw notFound('User not found');
    return toAuthenticatedUserDto(user);
  },

  async updateProfile(
    userId: string,
    patch: {
      username?: string;
      displayName?: string;
      bio?: string | null;
      avatarUrl?: string | null;
    },
  ): Promise<AuthenticatedUserDto> {
    if (patch.username) {
      const existing = await userModel.findByUsername(patch.username);
      if (existing && existing.id !== userId) {
        throw conflict('Username is already taken');
      }
    }
    await userModel.updateProfile(userId, patch);
    return this.getMe(userId);
  },

  async updatePrivacy(
    userId: string,
    patch: {
      privacyOnlineStatus?: PrivacyLevel;
      privacyWatchHistory?: PrivacyLevel;
      privacyWatchlist?: PrivacyLevel;
      allowFriendRequests?: boolean;
    },
  ): Promise<AuthenticatedUserDto> {
    await userModel.updatePrivacy(userId, patch);
    return this.getMe(userId);
  },

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    currentSessionId: string,
  ): Promise<void> {
    const user = await userModel.findById(userId);
    if (!user) throw notFound('User not found');
    if (!user.password_hash) {
      throw badRequest('Password login is not enabled on this OAuth account');
    }

    const valid = await verifyPassword(currentPassword, user.password_hash);
    if (!valid) {
      throw unauthorized('Current password is incorrect');
    }

    const nextHash = await hashPassword(newPassword);
    await userModel.updatePasswordHash(userId, nextHash);

    const sessions = await sessionModel.listActiveSessions(userId);
    await Promise.all(
      sessions
        .filter((s) => s.id !== currentSessionId)
        .map((s) => sessionModel.revokeSession(s.id, userId)),
    );
  },

  async getPublicProfile(
    username: string,
    viewerUserId?: string,
  ): Promise<PublicUserDto & { canViewWatchHistory: boolean; canViewWatchlist: boolean }> {
    const target = await userModel.findByUsername(username);
    if (!target) throw notFound('User profile not found');

    const isSelf = viewerUserId === target.id;
    const isFriend = viewerUserId ? await userModel.areFriends(viewerUserId, target.id) : false;

    const canSee = (setting: PrivacyLevel): boolean =>
      isSelf || setting === 'everyone' || (setting === 'friends' && isFriend);

    return {
      id: target.id,
      username: target.username,
      displayName: target.display_name,
      avatarUrl: target.avatar_url,
      bio: target.bio,
      lastSeenAt:
        canSee(target.privacy_online_status) && target.last_seen_at
          ? new Date(target.last_seen_at).toISOString()
          : null,
      allowFriendRequests: Boolean(target.allow_friend_requests),
      canViewWatchHistory: canSee(target.privacy_watch_history),
      canViewWatchlist: canSee(target.privacy_watchlist),
    };
  },

  async searchUsers(query: string, viewerUserId?: string): Promise<PublicUserDto[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) return [];
    return userModel.searchUsers(trimmed, viewerUserId);
  },

  async listSessions(userId: string, currentSessionId: string): Promise<SessionSummaryDto[]> {
    const sessions = await sessionModel.listActiveSessions(userId);
    return sessions.map((s) => ({
      id: s.id,
      deviceLabel: s.device_label,
      userAgent: s.user_agent,
      ipAddress: s.ip_address,
      lastUsedAt: new Date(s.last_used_at).toISOString(),
      createdAt: new Date(s.created_at).toISOString(),
      isCurrent: s.id === currentSessionId,
    }));
  },

  async revokeSession(userId: string, sessionId: string): Promise<void> {
    const revoked = await sessionModel.revokeSession(sessionId, userId);
    if (!revoked) {
      throw notFound('Session not found or already revoked');
    }
  },
};
