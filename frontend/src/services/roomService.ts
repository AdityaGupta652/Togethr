import { apiRequest } from './apiClient';
import type { RoomMessageItem, WatchRoomDetail } from '@/types';

export const roomService = {
  createRoom(payload: {
    name: string;
    movieId?: string | null;
    videoId?: string | null;
    sharedWebsiteUrl?: string | null;
    isPrivate?: boolean;
    hostOnlyControls?: boolean;
  }) {
    return apiRequest<{ room: WatchRoomDetail }>('/rooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listRecent() {
    return apiRequest<{ rooms: WatchRoomDetail[] }>('/rooms/recent');
  },

  getByCode(code: string) {
    return apiRequest<{ room: WatchRoomDetail }>(`/rooms/${encodeURIComponent(code)}`);
  },

  joinRoom(code: string) {
    return apiRequest<{ room: WatchRoomDetail }>(`/rooms/${encodeURIComponent(code)}/join`, {
      method: 'POST',
    });
  },

  leaveRoom(code: string) {
    return apiRequest<{ left: boolean }>(`/rooms/${encodeURIComponent(code)}/leave`, {
      method: 'POST',
    });
  },

  inviteFriends(code: string, friendIds: string[]) {
    return apiRequest<{ invitedCount: number; roomCode: string }>(
      `/rooms/${encodeURIComponent(code)}/invite`,
      {
        method: 'POST',
        body: JSON.stringify({ friendIds }),
      },
    );
  },

  updatePermissions(code: string, hostOnlyControls: boolean) {
    return apiRequest<{ roomCode: string; hostOnlyControls: boolean }>(
      `/rooms/${encodeURIComponent(code)}/permissions`,
      {
        method: 'PATCH',
        body: JSON.stringify({ hostOnlyControls }),
      },
    );
  },

  listMessages(code: string) {
    return apiRequest<{ messages: RoomMessageItem[] }>(
      `/rooms/${encodeURIComponent(code)}/messages`,
    );
  },

  sendMessage(code: string, content: string, sharedUrl?: string | null) {
    return apiRequest<{ message: RoomMessageItem }>(
      `/rooms/${encodeURIComponent(code)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ content, sharedUrl: sharedUrl ?? null }),
      },
    );
  },

  toggleReaction(code: string, messageId: string, emoji: string) {
    return apiRequest<{ messageId: string; emoji: string; added: boolean }>(
      `/rooms/${encodeURIComponent(code)}/messages/${encodeURIComponent(messageId)}/reactions`,
      {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      },
    );
  },

  updateSource(
    code: string,
    payload: { movieId?: string | null; videoId?: string | null; sharedWebsiteUrl?: string | null },
  ) {
    return apiRequest<{ room: WatchRoomDetail }>(
      `/rooms/${encodeURIComponent(code)}/source`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  },
};
