import { apiRequest } from './apiClient';

export interface AppNotification {
  id: string;
  type: 'friend_request' | 'room_invite' | 'incoming_call' | 'message' | 'system';
  title: string;
  body: string;
  payload: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export const notificationService = {
  list() {
    return apiRequest<{ notifications: AppNotification[]; unreadCount: number }>('/notifications');
  },

  markRead(id: string) {
    return apiRequest<{ read: boolean }>(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    });
  },

  markAllRead() {
    return apiRequest<{ readAll: boolean }>('/notifications/read-all', {
      method: 'POST',
    });
  },

  getVapidPublicKey() {
    return apiRequest<{ configured: boolean; publicKey: string | null }>(
      '/notifications/vapid-public-key',
      { skipAuthRefresh: true },
    );
  },

  async enableWebPush(): Promise<{ enabled: boolean; reason?: string }> {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      return { enabled: false, reason: 'Push notifications are not supported in this browser.' };
    }

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return { enabled: false, reason: 'Notification permission was not granted.' };
    }

    const vapid = await this.getVapidPublicKey();
    if (!vapid.configured || !vapid.publicKey) {
      return {
        enabled: false,
        reason: 'VAPID keys are not configured on the server (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY).',
      };
    }

    const registration = await navigator.serviceWorker.ready;
    const keyBytes = urlBase64ToUint8Array(vapid.publicKey);
    const sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes.buffer.slice(
        keyBytes.byteOffset,
        keyBytes.byteOffset + keyBytes.byteLength,
      ) as ArrayBuffer,
    });

    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      return { enabled: false, reason: 'Browser did not provide valid push subscription keys.' };
    }

    await apiRequest<{ subscribed: boolean }>('/notifications/push-subscribe', {
      method: 'POST',
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        },
      }),
    });

    return { enabled: true };
  },
};
