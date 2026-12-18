import { apiRequest } from './apiClient';
import type { AuthUser, PrivacyLevel, SessionInfo } from '@/types';

export const userService = {
  getMe() {
    return apiRequest<{ user: AuthUser }>('/users/me');
  },

  updateProfile(payload: {
    displayName?: string;
    username?: string;
    bio?: string | null;
    avatarUrl?: string | null;
  }) {
    return apiRequest<{ user: AuthUser }>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  updatePrivacy(payload: {
    privacyOnlineStatus?: PrivacyLevel;
    privacyWatchHistory?: PrivacyLevel;
    privacyWatchlist?: PrivacyLevel;
    allowFriendRequests?: boolean;
  }) {
    return apiRequest<{ user: AuthUser }>('/users/me/privacy', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  changePassword(currentPassword: string, newPassword: string) {
    return apiRequest<{ updated: boolean }>('/users/me/password', {
      method: 'PATCH',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  listSessions() {
    return apiRequest<{ sessions: SessionInfo[] }>('/users/me/sessions');
  },

  revokeSession(sessionId: string) {
    return apiRequest<{ revoked: boolean }>(`/users/me/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    });
  },
};
