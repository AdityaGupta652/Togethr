import { apiRequest } from './apiClient';
import type { PublicKeyBundle } from '@/crypto/e2ee';
import type {
  ConversationItem,
  FriendItem,
  FriendRequestItem,
  MessageItem,
  PublicUserSummary,
  SharedMediaItem,
} from '@/types';

export const socialService = {
  // Users & Friends
  searchUsers(q: string) {
    return apiRequest<{ users: PublicUserSummary[] }>(
      `/users/search?q=${encodeURIComponent(q)}`,
    );
  },

  listFriends() {
    return apiRequest<{ friends: FriendItem[] }>('/friends');
  },

  listFriendRequests() {
    return apiRequest<{ requests: FriendRequestItem[] }>('/friends/requests');
  },

  sendFriendRequest(receiverId: string) {
    return apiRequest<{ requestId: string; status: string }>('/friends/requests', {
      method: 'POST',
      body: JSON.stringify({ receiverId }),
    });
  },

  respondFriendRequest(requestId: string, action: 'accept' | 'reject' | 'cancel') {
    return apiRequest<{ requestId: string; status: string }>(
      `/friends/requests/${encodeURIComponent(requestId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      },
    );
  },

  removeFriend(friendId: string) {
    return apiRequest<{ removed: boolean }>(`/friends/${encodeURIComponent(friendId)}`, {
      method: 'DELETE',
    });
  },

  // E2EE Key Bundles
  registerKeyBundle(payload: Omit<PublicKeyBundle, 'userId'>) {
    return apiRequest<{ registered: boolean }>('/keys/bundle', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getConversationKeyBundles(conversationId: string) {
    return apiRequest<{ bundles: PublicKeyBundle[] }>(
      `/conversations/${encodeURIComponent(conversationId)}/keys`,
    );
  },

  // Conversations & Messages
  listConversations() {
    return apiRequest<{ conversations: ConversationItem[] }>('/conversations');
  },

  createConversation(payload: {
    type: 'direct' | 'group';
    title?: string;
    participantIds: string[];
    disappearingTtlSec?: number | null;
  }) {
    return apiRequest<{ conversation: ConversationItem }>('/conversations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateConversationSettings(
    conversationId: string,
    payload: { title?: string; disappearingTtlSec?: number | null },
  ) {
    return apiRequest<{ updated: boolean }>(
      `/conversations/${encodeURIComponent(conversationId)}/settings`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  },

  listMessages(conversationId: string, limit = 50) {
    return apiRequest<{ messages: MessageItem[] }>(
      `/conversations/${encodeURIComponent(conversationId)}/messages?limit=${limit}`,
    );
  },

  sendMessage(
    conversationId: string,
    payload: {
      messageType: 'text' | 'image' | 'video' | 'link' | 'media_share';
      ciphertext: string;
      encryptionHeader?: unknown;
      isE2ee: boolean;
      sharedLinkUrl?: string | null;
    },
  ) {
    return apiRequest<{ message: MessageItem }>(
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  async sendEncryptedMediaMessage(
    conversationId: string,
    accessToken: string,
    formData: FormData,
  ): Promise<{ message: MessageItem }> {
    const base = import.meta.env.VITE_API_URL || '/api/v1';
    const res = await fetch(
      `${base}/conversations/${encodeURIComponent(conversationId)}/media-message`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        credentials: 'include',
        body: formData,
      },
    );
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.error?.message || 'Failed to upload encrypted attachment');
    }
    return json.data as { message: MessageItem };
  },

  deleteMessage(messageId: string) {
    return apiRequest<{ deleted: boolean }>(`/messages/${encodeURIComponent(messageId)}`, {
      method: 'DELETE',
    });
  },

  toggleReaction(messageId: string, emoji: string) {
    return apiRequest<{ messageId: string; emoji: string; added: boolean }>(
      `/messages/${encodeURIComponent(messageId)}/reactions`,
      {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      },
    );
  },

  listSharedMedia(conversationId: string, type: 'image' | 'video' | 'link') {
    return apiRequest<{ items: SharedMediaItem[] }>(
      `/conversations/${encodeURIComponent(conversationId)}/media?type=${type}`,
    );
  },

  getSignedAttachmentUrl(attachmentId: string) {
    return apiRequest<{ url: string; expiresAt: number }>(
      `/media/signed/${encodeURIComponent(attachmentId)}`,
    );
  },
};
