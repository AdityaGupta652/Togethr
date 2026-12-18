import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import { chatModel } from './models/chat.model.js';
import { friendModel } from './models/friend.model.js';
import { sessionModel, type SessionRow } from './models/session.model.js';
import { userModel, type UserWithProfileRow } from './models/user.model.js';
import { signMediaAccessUrl, verifyMediaSignature } from './services/mediaUpload.service.js';
import { sha256Hex } from './utils/crypto.js';
import { signAccessToken } from './utils/jwt.js';
import {
  decryptFromSender,
  encryptAttachmentBytes,
  encryptForRecipients,
  ensureLocalDeviceIdentity,
  type PublicKeyBundle,
} from '../../frontend/src/crypto/e2ee.js';

function mockSession(userId = '11111111-1111-4111-8111-111111111111') {
  const token = signAccessToken({ sub: userId, sessionId: 'sess-p4', email: 'u@example.com' });
  vi.spyOn(sessionModel, 'findActiveById').mockResolvedValue({
    id: 'sess-p4',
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

describe('Phase 4 True E2EE Cryptographic Round-Trip (WebCrypto)', () => {
  it('encrypts for Alice & Bob, rejects Eve decryption, and encrypts attachment bytes', async () => {
    const aliceId = 'alice-user-1';
    const bobId = 'bob-user-2';
    const eveId = 'eve-attacker-3';
    const convId = 'conv-e2ee-test';

    const aliceKeys = await ensureLocalDeviceIdentity(aliceId);
    const bobKeys = await ensureLocalDeviceIdentity(bobId);
    await ensureLocalDeviceIdentity(eveId);

    const recipientBundles: PublicKeyBundle[] = [
      { userId: aliceId, ...aliceKeys.publicBundlePayload },
      { userId: bobId, ...bobKeys.publicBundlePayload },
    ];

    const secretPayload = JSON.stringify({ text: 'Meet in Watch Room TGR-9910 at 9pm!' });
    const encrypted = await encryptForRecipients(secretPayload, recipientBundles, convId);

    // Server sees zero plaintext
    expect(encrypted.ciphertext).not.toContain('Watch Room');
    expect(encrypted.ciphertext).not.toContain('TGR-9910');

    // Bob and Alice can both decrypt
    const bobDecrypted = await decryptFromSender(
      bobId,
      encrypted.ciphertext,
      encrypted.encryptionHeader,
      convId,
    );
    const aliceDecrypted = await decryptFromSender(
      aliceId,
      encrypted.ciphertext,
      encrypted.encryptionHeader,
      convId,
    );

    expect(bobDecrypted).toBe(secretPayload);
    expect(aliceDecrypted).toBe(secretPayload);

    // Eve cannot decrypt
    await expect(
      decryptFromSender(eveId, encrypted.ciphertext, encrypted.encryptionHeader, convId),
    ).rejects.toThrow();

    // Tampered conversation AAD fails authenticated decryption
    await expect(
      decryptFromSender(bobId, encrypted.ciphertext, encrypted.encryptionHeader, 'wrong-conv-id'),
    ).rejects.toThrow();

    // Attachment encryption produces opaque bytes distinct from plaintext
    const plainMedia = new TextEncoder().encode('SENSITIVE_IMAGE_BYTES_HEADER');
    const { encryptedBlob, fileKeyBase64, fileIvBase64 } = await encryptAttachmentBytes(
      plainMedia.buffer,
    );
    const encryptedText = new TextDecoder().decode(await encryptedBlob.arrayBuffer());
    expect(encryptedText).not.toContain('SENSITIVE_IMAGE_BYTES_HEADER');
    expect(fileKeyBase64.length).toBeGreaterThan(20);
    expect(fileIvBase64.length).toBeGreaterThan(10);
  });
});

describe('Phase 4 Friends, Messaging & Signed Media Routes', () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('prevents self friend request and respects privacy opt-out', async () => {
    const userId = '11111111-1111-4111-8111-111111111111';
    const targetId = '22222222-2222-4222-8222-222222222222';
    const token = mockSession(userId);

    const selfRes = await request(app)
      .post('/api/v1/friends/requests')
      .set('Authorization', `Bearer ${token}`)
      .send({ receiverId: userId });
    expect(selfRes.status).toBe(400);

    vi.spyOn(userModel, 'findById').mockResolvedValue({
      id: targetId,
      allow_friend_requests: 0,
    } as unknown as UserWithProfileRow);

    const blockedRes = await request(app)
      .post('/api/v1/friends/requests')
      .set('Authorization', `Bearer ${token}`)
      .send({ receiverId: targetId });
    expect(blockedRes.status).toBe(403);
  });

  it('blocks non-participants from reading or sending conversation messages', async () => {
    const token = mockSession('11111111-1111-4111-8111-111111111111');
    vi.spyOn(chatModel, 'isParticipant').mockResolvedValue(false);

    const readRes = await request(app)
      .get('/api/v1/conversations/conv-private/messages')
      .set('Authorization', `Bearer ${token}`);
    expect(readRes.status).toBe(403);

    const sendRes = await request(app)
      .post('/api/v1/conversations/conv-private/messages')
      .set('Authorization', `Bearer ${token}`)
      .send({
        messageType: 'text',
        ciphertext: 'base64ciphertext',
        isE2ee: true,
      });
    expect(sendRes.status).toBe(403);
  });

  it('persists E2EE message and fetches shared media tabs for participants', async () => {
    const userId = '11111111-1111-4111-8111-111111111111';
    const token = mockSession(userId);

    vi.spyOn(chatModel, 'isParticipant').mockResolvedValue(true);
    vi.spyOn(chatModel, 'findConversationById').mockResolvedValue({
      id: 'conv-1',
      disappearing_ttl_sec: null,
    } as never);
    const createSpy = vi.spyOn(chatModel, 'createMessage').mockResolvedValue('msg-1');
    vi.spyOn(chatModel, 'listMessages').mockResolvedValue([
      {
        id: 'msg-1',
        conversationId: 'conv-1',
        senderId: userId,
        senderUsername: 'alice',
        senderDisplayName: 'Alice',
        messageType: 'text',
        ciphertext: 'opaque_cipher',
        encryptionHeader: { alg: 'ECDH-P256+HKDF-SHA256+AES-256-GCM' },
        isE2ee: true,
        sharedLinkUrl: null,
        expiresAt: null,
        createdAt: new Date().toISOString(),
        attachments: [],
        reactions: [],
      },
    ]);

    const res = await request(app)
      .post('/api/v1/conversations/conv-1/messages')
      .set('Authorization', `Bearer ${token}`)
      .send({
        messageType: 'text',
        ciphertext: 'opaque_cipher',
        encryptionHeader: { alg: 'ECDH-P256+HKDF-SHA256+AES-256-GCM' },
        isE2ee: true,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.message.isE2ee).toBe(true);
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({ ciphertext: 'opaque_cipher', isE2ee: true }),
    );

    vi.spyOn(chatModel, 'listSharedMedia').mockResolvedValue([
      { messageId: 'msg-2', url: 'https://archive.org', createdAt: new Date().toISOString() },
    ]);
    const mediaRes = await request(app)
      .get('/api/v1/conversations/conv-1/media?type=link')
      .set('Authorization', `Bearer ${token}`);
    expect(mediaRes.status).toBe(200);
    expect(mediaRes.body.data.items).toHaveLength(1);
  });

  it('signs and verifies time-limited media URLs securely', () => {
    const signed = signMediaAccessUrl('att-123', 'user-1');
    const urlObj = new URL(`http://localhost${signed.url}`);
    const exp = Number(urlObj.searchParams.get('exp'));
    const sig = urlObj.searchParams.get('sig') || '';

    expect(verifyMediaSignature('att-123', 'user-1', exp, sig)).toBe(true);
    expect(verifyMediaSignature('att-123', 'user-2', exp, sig)).toBe(false);
    expect(verifyMediaSignature('att-123', 'user-1', exp - 999999, sig)).toBe(false);
    expect(verifyMediaSignature('att-123', 'user-1', exp, 'tampered_sig')).toBe(false);
  });

  it('verifies friend request acceptance triggers friendship creation', async () => {
    const userId = '22222222-2222-4222-8222-222222222222';
    const token = mockSession(userId);
    vi.spyOn(friendModel, 'findRequestById').mockResolvedValue({
      id: 'req-1',
      sender_id: '11111111-1111-4111-8111-111111111111',
      receiver_id: userId,
      status: 'pending',
    } as never);
    const respondSpy = vi.spyOn(friendModel, 'respondToRequest').mockResolvedValue();

    const res = await request(app)
      .patch('/api/v1/friends/requests/req-1')
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'accept' });

    expect(res.status).toBe(200);
    expect(respondSpy).toHaveBeenCalledWith(
      'req-1',
      'accepted',
      '11111111-1111-4111-8111-111111111111',
      userId,
    );
  });
});
