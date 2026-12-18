import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { callModel, type CallDto } from './models/call.model.js';
import { roomModel } from './models/room.model.js';
import { sessionModel, type SessionRow } from './models/session.model.js';
import { userModel, type UserWithProfileRow } from './models/user.model.js';
import { mintLiveKitToken } from './services/livekit.service.js';
import { sha256Hex } from './utils/crypto.js';
import { signAccessToken } from './utils/jwt.js';

function mockSession(userId = '11111111-1111-4111-8111-111111111111') {
  const token = signAccessToken({ sub: userId, sessionId: 'sess-p6', email: 'u@example.com' });
  vi.spyOn(sessionModel, 'findActiveById').mockResolvedValue({
    id: 'sess-p6',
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

function makeCall(overrides: Partial<CallDto> = {}): CallDto {
  return {
    id: 'call-1',
    callType: 'direct_video',
    livekitRoomName: 'togethr-call-call-1',
    initiatorId: '11111111-1111-4111-8111-111111111111',
    watchRoomId: null,
    status: 'ringing',
    startedAt: new Date().toISOString(),
    endedAt: null,
    durationSec: null,
    participants: [
      {
        userId: '11111111-1111-4111-8111-111111111111',
        username: 'maya',
        displayName: 'Maya',
        avatarUrl: null,
        joinedAt: new Date().toISOString(),
        leftAt: null,
      },
      {
        userId: '22222222-2222-4222-8222-222222222222',
        username: 'leo',
        displayName: 'Leo',
        avatarUrl: null,
        joinedAt: null,
        leftAt: null,
      },
    ],
    ...overrides,
  };
}

describe('Phase 6 LiveKit Calling & Signaling', () => {
  const app = createApp();
  const origUrl = env.LIVEKIT_URL;
  const origKey = env.LIVEKIT_API_KEY;
  const origSecret = env.LIVEKIT_API_SECRET;

  afterEach(() => {
    env.LIVEKIT_URL = origUrl;
    env.LIVEKIT_API_KEY = origKey;
    env.LIVEKIT_API_SECRET = origSecret;
    vi.restoreAllMocks();
  });

  it('reports unconfigured LiveKit status and rejects call initiation with 503', async () => {
    env.LIVEKIT_URL = '';
    env.LIVEKIT_API_KEY = '';
    env.LIVEKIT_API_SECRET = '';

    const statusRes = await request(app).get('/api/v1/calls/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.livekitConfigured).toBe(false);

    const callerId = '11111111-1111-4111-8111-111111111111';
    const recipientId = '22222222-2222-4222-8222-222222222222';
    const token = mockSession(callerId);

    vi.spyOn(userModel, 'findById').mockResolvedValue({
      id: callerId,
      display_name: 'Maya',
    } as UserWithProfileRow);

    const initRes = await request(app)
      .post('/api/v1/calls/initiate')
      .set('Authorization', `Bearer ${token}`)
      .send({ callType: 'direct_video', participantIds: [recipientId] });

    expect(initRes.status).toBe(503);
    expect(initRes.body.error.code).toBe('SERVICE_UNAVAILABLE');
  });

  it('mints valid LiveKit JWT tokens when credentials are configured', async () => {
    env.LIVEKIT_URL = 'wss://demo.livekit.cloud';
    env.LIVEKIT_API_KEY = 'devkey_test';
    env.LIVEKIT_API_SECRET = 'secret_key_for_livekit_testing_32chars';

    const grant = await mintLiveKitToken({
      roomName: 'togethr-call-123',
      participantIdentity: 'user-abc',
      participantName: 'Maya',
    });

    expect(grant.livekitUrl).toBe('wss://demo.livekit.cloud');
    const decoded = jwt.verify(grant.token, 'secret_key_for_livekit_testing_32chars') as {
      sub: string;
      name: string;
      video: { room: string; roomJoin: boolean; canPublish: boolean };
    };
    expect(decoded.sub).toBe('user-abc');
    expect(decoded.name).toBe('Maya');
    expect(decoded.video.room).toBe('togethr-call-123');
    expect(decoded.video.roomJoin).toBe(true);
    expect(decoded.video.canPublish).toBe(true);
  });

  it('initiates 1:1 call, accepts call, and blocks non-participants', async () => {
    env.LIVEKIT_URL = 'wss://demo.livekit.cloud';
    env.LIVEKIT_API_KEY = 'devkey_test';
    env.LIVEKIT_API_SECRET = 'secret_key_for_livekit_testing_32chars';

    const callerId = '11111111-1111-4111-8111-111111111111';
    const recipientId = '22222222-2222-4222-8222-222222222222';
    const callerToken = mockSession(callerId);

    vi.spyOn(userModel, 'findById').mockResolvedValue({
      id: callerId,
      username: 'maya',
      display_name: 'Maya',
      avatar_url: null,
    } as UserWithProfileRow);
    vi.spyOn(callModel, 'createCall').mockResolvedValue('call-1');
    vi.spyOn(callModel, 'findById').mockResolvedValue(makeCall());

    const initRes = await request(app)
      .post('/api/v1/calls/initiate')
      .set('Authorization', `Bearer ${callerToken}`)
      .send({ callType: 'direct_video', participantIds: [recipientId] });

    expect(initRes.status).toBe(201);
    expect(initRes.body.data.livekit.token).toBeTypeOf('string');

    // Non-participant blocked from responding
    const strangerToken = mockSession('33333333-3333-4333-8333-333333333333');
    vi.spyOn(callModel, 'isParticipant').mockResolvedValueOnce(false);
    const forbiddenRes = await request(app)
      .post('/api/v1/calls/call-1/respond')
      .set('Authorization', `Bearer ${strangerToken}`)
      .send({ action: 'accept' });
    expect(forbiddenRes.status).toBe(403);

    // Recipient accepts call
    const recipientToken = mockSession(recipientId);
    vi.spyOn(callModel, 'isParticipant').mockResolvedValueOnce(true);
    vi.spyOn(callModel, 'markParticipantJoined').mockResolvedValue();
    vi.spyOn(callModel, 'updateStatus').mockResolvedValue();

    const acceptRes = await request(app)
      .post('/api/v1/calls/call-1/respond')
      .set('Authorization', `Bearer ${recipientToken}`)
      .send({ action: 'accept' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.livekit.token).toBeTypeOf('string');
  });

  it('mints Watch Room LiveKit token only for active Watch Room participants', async () => {
    env.LIVEKIT_URL = 'wss://demo.livekit.cloud';
    env.LIVEKIT_API_KEY = 'devkey_test';
    env.LIVEKIT_API_SECRET = 'secret_key_for_livekit_testing_32chars';

    const userId = '11111111-1111-4111-8111-111111111111';
    const token = mockSession(userId);

    vi.spyOn(roomModel, 'findByCode').mockResolvedValue({
      id: 'room-watch-1',
      roomCode: 'TGR-AB12CD',
      name: 'Movie Night',
      hostUserId: 'other-host',
      isPrivate: true,
      hostOnlyControls: true,
      isPlaying: false,
      currentTimeSec: 0,
      stateUpdatedAt: new Date().toISOString(),
      sharedWebsiteUrl: null,
      media: null,
      participants: [],
      createdAt: new Date().toISOString(),
    });
    vi.spyOn(roomModel, 'isActiveParticipant').mockResolvedValueOnce(false);

    const blocked = await request(app)
      .post('/api/v1/calls/watch-room/TGR-AB12CD/token')
      .set('Authorization', `Bearer ${token}`);
    expect(blocked.status).toBe(403);
  });
});
