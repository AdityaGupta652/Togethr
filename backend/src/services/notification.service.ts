import * as webpush from 'web-push';
import { env } from '../config/env.js';
import { notificationModel } from '../models/notification.model.js';
import { notFound } from '../utils/errors.js';

export function isWebPushConfigured(): boolean {
  return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
}

export const notificationService = {
  async listNotifications(userId: string) {
    const notifications = await notificationModel.listForUser(userId);
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return { notifications, unreadCount };
  },

  async markRead(userId: string, notificationId: string) {
    const updated = await notificationModel.markRead(userId, notificationId);
    if (!updated) throw notFound('Notification not found');
    return { read: true };
  },

  async markAllRead(userId: string) {
    await notificationModel.markAllRead(userId);
    return { readAll: true };
  },

  async subscribePush(
    userId: string,
    sub: { endpoint: string; keys: { p256dh: string; auth: string } },
  ) {
    await notificationModel.savePushSubscription({
      userId,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
    });
    return { subscribed: true, pushConfigured: isWebPushConfigured() };
  },

  async unsubscribePush(userId: string, endpoint: string) {
    await notificationModel.deletePushSubscription(userId, endpoint);
    return { unsubscribed: true };
  },

  async sendPushToUser(
    userId: string,
    payload: { title: string; body: string; url?: string },
  ): Promise<{ sent: number }> {
    if (!isWebPushConfigured()) {
      return { sent: 0 };
    }

    webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
    const subs = await notificationModel.listPushSubscriptions(userId);
    let sent = 0;

    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload),
        );
        sent += 1;
      } catch (err: unknown) {
        const status = (err as { statusCode?: number })?.statusCode;
        if (status === 404 || status === 410) {
          await notificationModel.deletePushSubscription(userId, sub.endpoint).catch(() => {});
        }
      }
    }
    return { sent };
  },
};
