import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { callModel } from './models/call.model.js';
import { mediaModel } from './models/media.model.js';
import { roomModel, type WatchRoomDto } from './models/room.model.js';
import { sessionModel, type SessionRow } from './models/session.model.js';
import { userModel, type UserWithProfileRow } from './models/user.model.js';
import { sha256Hex } from './utils/crypto.js';
import { signAccessToken } from './utils/jwt.js';

function mockSession(userId = 'host-1') {
  const token = signAccessToken({ sub: userId, sessionId: 'sess-p7', email: 'u@example.com' });
  vi.spyOn(sessionModel, 'findActiveById').mockResolvedValue({
    id: 'sess-p7',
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

function makeRoom(): WatchRoomDto {
  return {
    id: 'room-unified-1',
    roomCode: 'TGR-UNIF77',
    name: 'Unified Theater',
    hostUserId: 'host-1',
    isPrivate: true,
    hostOnlyControls: true,
    isPlaying: true,
    currentTimeSec: 45,
    stateUpdatedAt: new Date().toISOString(),
    sharedWebsiteUrl: null,
    media: {
      kind: 'movie',
      id: '11111111-1111-4111-8111-111111111101',
      title: 'Big Buck Bunny',
      description: 'Open animated short',
      genreOrCategory: 'Animation',
      streamUrl: 'https://example.com/bbb.mp4',
      thumbnailUrl: 'https://example.com/bbb.jpg',
      durationSec: 596,
    },
    participants: [
      {
        userId: 'host-1',
        username: 'maya',
        displayName: 'Maya',
        avatarUrl: null,
        role: 'host',
        joinedAt: new Date().toISOString(),
      },
      {
        userId: 'viewer-2',
        username: 'leo',
        displayName: 'Leo',
        avatarUrl: null,
        role: 'viewer',
        joinedAt: new Date().toISOString(),
      },
    ],
    createdAt: new Date().toISOString(),
  };
}

describe('Phase 7 Unified Watch Room (Stream + Call + Chat)', () => {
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

  it('toggles emoji reactions on Watch Room messages for participants', async () => {
    const token = mockSession('viewer-2');
    const room = makeRoom();
    vi.spyOn(roomModel, 'findByCode').mockResolvedValue(room);
    vi.spyOn(roomModel, 'isActiveParticipant').mockResolvedValue(true);
    vi.spyOn(roomModel, 'findRoomMessageById').mockResolvedValue({
      id: 'rm-99',
      room_id: room.id,
    } as never);
    const toggleSpy = vi.spyOn(roomModel, 'toggleRoomReaction').mockResolvedValue(true);

    const res = await request(app)
      .post('/api/v1/rooms/TGR-UNIF77/messages/rm-99/reactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ emoji: '🍿' });

    expect(res.status).toBe(200);
    expect(res.body.data.added).toBe(true);
    expect(toggleSpy).toHaveBeenCalledWith('rm-99', 'viewer-2', '🍿');
  });

  it('allows host to switch media source and blocks non-hosts', async () => {
    const viewerToken = mockSession('viewer-2');
    const room = makeRoom();
    vi.spyOn(roomModel, 'findByCode').mockResolvedValue(room);

    const forbiddenRes = await request(app)
      .patch('/api/v1/rooms/TGR-UNIF77/source')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ videoId: '22222222-2222-4222-8222-222222222201' });
    expect(forbiddenRes.status).toBe(403);

    const hostToken = mockSession('host-1');
    const newVideoId = '22222222-2222-4222-8222-222222222201';
    vi.spyOn(mediaModel, 'findVideoById').mockResolvedValue({
      id: newVideoId,
      title: 'Elephants Dream',
      slug: 'elephants-dream',
      description: 'Open film',
      category: 'Short Film',
      creatorName: 'Orange',
      durationSec: 653,
      thumbnailUrl: 'https://example.com/ed.jpg',
      streamUrl: 'https://example.com/ed.mp4',
      licenseType: 'creative_commons',
      isTrending: true,
      isFavourite: false,
    });
    const updateSpy = vi.spyOn(roomModel, 'updateMediaSource').mockResolvedValue();
    vi.spyOn(roomModel, 'findById').mockResolvedValue({
      ...room,
      isPlaying: false,
      currentTimeSec: 0,
    });

    const okRes = await request(app)
      .patch('/api/v1/rooms/TGR-UNIF77/source')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ videoId: newVideoId });

    expect(okRes.status).toBe(200);
    expect(updateSpy).toHaveBeenCalledWith(room.id, { videoId: newVideoId });
  });

  it('mints LiveKit SFU token inside an active Watch Room for simultaneous call + stream + chat', async () => {
    env.LIVEKIT_URL = 'wss://demo.livekit.cloud';
    env.LIVEKIT_API_KEY = 'devkey_test';
    env.LIVEKIT_API_SECRET = 'secret_key_for_livekit_testing_32chars';

    const token = mockSession('viewer-2');
    const room = makeRoom();

    vi.spyOn(roomModel, 'findByCode').mockResolvedValue(room);
    vi.spyOn(roomModel, 'isActiveParticipant').mockResolvedValue(true);
    vi.spyOn(userModel, 'findById').mockResolvedValue({
      id: 'viewer-2',
      display_name: 'Leo',
    } as UserWithProfileRow);
    vi.spyOn(callModel, 'findActiveWatchRoomCall').mockResolvedValue(null);
    vi.spyOn(callModel, 'createCall').mockResolvedValue('call-watch-1');
    vi.spyOn(callModel, 'findById').mockResolvedValue({
      id: 'call-watch-1',
      callType: 'watch_room',
      livekitRoomName: `togethr-watch-${room.id}`,
      initiatorId: 'viewer-2',
      watchRoomId: room.id,
      status: 'active',
      startedAt: new Date().toISOString(),
      endedAt: null,
      durationSec: null,
      participants: [],
    });

    const res = await request(app)
      .post('/api/v1/calls/watch-room/TGR-UNIF77/token')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.livekit.roomName).toBe(`togethr-watch-${room.id}`);
    expect(res.body.data.livekit.token).toBeTypeOf('string');
  });
});
