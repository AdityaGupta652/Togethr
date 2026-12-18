import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { notificationModel } from './models/notification.model.js';
import { sessionModel, type SessionRow } from './models/session.model.js';
import { sha256Hex } from './utils/crypto.js';
import { signAccessToken } from './utils/jwt.js';

function mockSession(userId = 'user-p8-1') {
  const token = signAccessToken({ sub: userId, sessionId: 'sess-p8', email: 'u@example.com' });
  vi.spyOn(sessionModel, 'findActiveById').mockResolvedValue({
    id: 'sess-p8',
    user_id: userId,
    refresh_token_hash: sha256Hex('r'),
    device_label: 'Test',
    user_agent: null,
    ip_address: null,
    expires_at: new Date(Date.now() + 60_000),
    revoked_at: null,
    last_used_at: new Date(),
    created_at: new Date(),
  } satisfies SessionRow);
  return token;
}

describe('Phase 8 Notifications, Web Push & Security Hardening', () => {
  const app = createApp();
  const origPub = env.VAPID_PUBLIC_KEY;
  const origPriv = env.VAPID_PRIVATE_KEY;

  afterEach(() => {
    env.VAPID_PUBLIC_KEY = origPub;
    env.VAPID_PRIVATE_KEY = origPriv;
    vi.restoreAllMocks();
  });

  it('includes Helmet security headers and hides X-Powered-By', async () => {
    const res = await request(app).get('/api/v1/notifications/vapid-public-key');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.status).toBe(200);
  });

  it('returns unconfigured VAPID status when keys are absent and exposes public key when set', async () => {
    env.VAPID_PUBLIC_KEY = '';
    env.VAPID_PRIVATE_KEY = '';
    const unconf = await request(app).get('/api/v1/notifications/vapid-public-key');
    expect(unconf.body.data.configured).toBe(false);
    expect(unconf.body.data.publicKey).toBeNull();

    env.VAPID_PUBLIC_KEY = 'BTestPublicKey12345';
    env.VAPID_PRIVATE_KEY = 'TestPrivateKey12345';
    const conf = await request(app).get('/api/v1/notifications/vapid-public-key');
    expect(conf.body.data.configured).toBe(true);
    expect(conf.body.data.publicKey).toBe('BTestPublicKey12345');
  });

  it('lists notifications, marks read, and validates Web Push subscriptions', async () => {
    const token = mockSession('user-p8-1');
    vi.spyOn(notificationModel, 'listForUser').mockResolvedValue([
      {
        id: 'n1',
        type: 'room_invite',
        title: 'Watch Room Invitation',
        body: 'Join TGR-123456',
        payload: { roomCode: 'TGR-123456' },
        isRead: false,
        createdAt: new Date().toISOString(),
      },
    ]);

    const listRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.unreadCount).toBe(1);

    vi.spyOn(notificationModel, 'markRead').mockResolvedValue(true);
    const readRes = await request(app)
      .patch('/api/v1/notifications/n1/read')
      .set('Authorization', `Bearer ${token}`);
    expect(readRes.status).toBe(200);

    const invalidPush = await request(app)
      .post('/api/v1/notifications/push-subscribe')
      .set('Authorization', `Bearer ${token}`)
      .send({ endpoint: 'not-a-url', keys: { p256dh: 'short', auth: 'short' } });
    expect(invalidPush.status).toBe(400);

    const saveSpy = vi.spyOn(notificationModel, 'savePushSubscription').mockResolvedValue();
    const okPush = await request(app)
      .post('/api/v1/notifications/push-subscribe')
      .set('Authorization', `Bearer ${token}`)
      .send({
        endpoint: 'https://fcm.googleapis.com/fcm/send/example-endpoint',
        keys: { p256dh: 'p256dh_key_value_12345', auth: 'auth_secret_12345' },
      });
    expect(okPush.status).toBe(201);
    expect(saveSpy).toHaveBeenCalled();
  });
});
