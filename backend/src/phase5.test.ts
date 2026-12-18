import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import { mediaModel } from './models/media.model.js';
import { roomModel, type WatchRoomDto } from './models/room.model.js';
import { sessionModel, type SessionRow } from './models/session.model.js';
import { canControlPlayback } from './services/room.service.js';
import { sha256Hex } from './utils/crypto.js';
import { signAccessToken } from './utils/jwt.js';

function mockSession(userId = 'host-1111-2222') {
  const token = signAccessToken({ sub: userId, sessionId: 'sess-p5', email: 'host@example.com' });
  vi.spyOn(sessionModel, 'findActiveById').mockResolvedValue({
    id: 'sess-p5',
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

function makeRoom(overrides: Partial<WatchRoomDto> = {}): WatchRoomDto {
  return {
    id: 'room-1',
    roomCode: 'TGR-AB12CD',
    name: 'Friday Movie Night',
    hostUserId: 'host-1111-2222',
    isPrivate: true,
    hostOnlyControls: true,
    isPlaying: false,
    currentTimeSec: 0,
    stateUpdatedAt: new Date().toISOString(),
    sharedWebsiteUrl: null,
    media: {
      kind: 'movie',
      id: '11111111-1111-4111-8111-111111111101',
      title: 'Big Buck Bunny',
      streamUrl: 'https://example.com/bbb.mp4',
      thumbnailUrl: 'https://example.com/bbb.jpg',
      durationSec: 596,
    },
    participants: [
      {
        userId: 'host-1111-2222',
        username: 'maya',
        displayName: 'Maya',
        avatarUrl: null,
        role: 'host',
        joinedAt: new Date().toISOString(),
      },
      {
        userId: 'viewer-3333-4444',
        username: 'leo',
        displayName: 'Leo',
        avatarUrl: null,
        role: 'viewer',
        joinedAt: new Date().toISOString(),
      },
    ],
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('Phase 5 Watch Together Permissions & Routes', () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('enforces host-only vs collaborative playback permissions', () => {
    const hostOnlyRoom = makeRoom({ hostOnlyControls: true });
    expect(canControlPlayback(hostOnlyRoom, 'host-1111-2222')).toBe(true);
    expect(canControlPlayback(hostOnlyRoom, 'viewer-3333-4444')).toBe(false);
    expect(canControlPlayback(hostOnlyRoom, 'stranger-999')).toBe(false);

    const collabRoom = makeRoom({ hostOnlyControls: false });
    expect(canControlPlayback(collabRoom, 'viewer-3333-4444')).toBe(true);
    expect(canControlPlayback(collabRoom, 'stranger-999')).toBe(false);
  });

  it('creates a Watch Room with a unique TGR- code and selected movie', async () => {
    const token = mockSession('host-1111-2222');
    const movieId = '11111111-1111-4111-8111-111111111101';

    vi.spyOn(mediaModel, 'findMovieById').mockResolvedValue({
      id: movieId,
      title: 'Big Buck Bunny',
      slug: 'big-buck-bunny',
      description: 'Open film',
      genre: 'Animation',
      releaseYear: 2008,
      durationSec: 596,
      thumbnailUrl: 'https://example.com/bbb.jpg',
      streamUrl: 'https://example.com/bbb.mp4',
      licenseType: 'creative_commons',
      isFeatured: true,
      inWatchlist: false,
    });
    vi.spyOn(roomModel, 'findByCode').mockResolvedValue(null);
    const createSpy = vi.spyOn(roomModel, 'createRoom').mockResolvedValue('room-1');
    vi.spyOn(roomModel, 'findById').mockResolvedValue(makeRoom());

    const res = await request(app)
      .post('/api/v1/rooms')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Friday Movie Night',
        movieId,
        isPrivate: true,
        hostOnlyControls: true,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.room.roomCode).toMatch(/^TGR-/);
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        roomCode: expect.stringMatching(/^TGR-[A-Z0-9]{6}$/),
        hostUserId: 'host-1111-2222',
      }),
    );
  });

  it('protects private rooms from unjoined viewers and allows joining by code', async () => {
    const viewerToken = mockSession('viewer-3333-4444');
    const room = makeRoom({ isPrivate: true });

    vi.spyOn(roomModel, 'findByCode').mockResolvedValue(room);
    vi.spyOn(roomModel, 'isActiveParticipant').mockResolvedValue(false);

    const peekRes = await request(app)
      .get('/api/v1/rooms/TGR-AB12CD')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(peekRes.status).toBe(403);

    const joinSpy = vi.spyOn(roomModel, 'addOrRejoinParticipant').mockResolvedValue();
    vi.spyOn(roomModel, 'findById').mockResolvedValue(room);

    const joinRes = await request(app)
      .post('/api/v1/rooms/TGR-AB12CD/join')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(joinRes.status).toBe(200);
    expect(joinSpy).toHaveBeenCalledWith('room-1', 'viewer-3333-4444', 'viewer');
  });

  it('blocks non-hosts from modifying room permissions', async () => {
    const viewerToken = mockSession('viewer-3333-4444');
    vi.spyOn(roomModel, 'findByCode').mockResolvedValue(makeRoom());

    const res = await request(app)
      .patch('/api/v1/rooms/TGR-AB12CD/permissions')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ hostOnlyControls: false });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('persists room chat messages and friend invitations for active participants', async () => {
    const hostToken = mockSession('host-1111-2222');
    const room = makeRoom();
    vi.spyOn(roomModel, 'findByCode').mockResolvedValue(room);
    vi.spyOn(roomModel, 'isActiveParticipant').mockResolvedValue(true);

    const msgSpy = vi.spyOn(roomModel, 'createRoomMessage').mockResolvedValue({
      id: 'rm-1',
      roomId: 'room-1',
      userId: 'host-1111-2222',
      username: 'maya',
      displayName: 'Maya',
      content: 'Starting now!',
      sharedUrl: 'https://en.wikipedia.org',
      createdAt: new Date().toISOString(),
    });

    const msgRes = await request(app)
      .post('/api/v1/rooms/TGR-AB12CD/messages')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ content: 'Starting now!', sharedUrl: 'https://en.wikipedia.org' });

    expect(msgRes.status).toBe(201);
    expect(msgSpy).toHaveBeenCalled();

    const inviteSpy = vi.spyOn(roomModel, 'createInviteNotifications').mockResolvedValue();
    const invRes = await request(app)
      .post('/api/v1/rooms/TGR-AB12CD/invite')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ friendIds: ['22222222-2222-4222-8222-222222222222'] });

    expect(invRes.status).toBe(200);
    expect(inviteSpy).toHaveBeenCalledWith(
      'room-1',
      'TGR-AB12CD',
      'Friday Movie Night',
      'host-1111-2222',
      ['22222222-2222-4222-8222-222222222222'],
    );
  });
});
