import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import { mediaModel } from './models/media.model.js';
import { sessionModel, type SessionRow } from './models/session.model.js';
import { websiteModel } from './models/website.model.js';
import { sha256Hex } from './utils/crypto.js';
import { signAccessToken } from './utils/jwt.js';

function mockAuthenticatedSession(userId = 'user-1111-2222') {
  const token = signAccessToken({ sub: userId, sessionId: 'sess-p3', email: 'user@example.com' });
  vi.spyOn(sessionModel, 'findActiveById').mockResolvedValue({
    id: 'sess-p3',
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

describe('Phase 3 Website Explorer & Media Routes', () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists websites with query and category filters', async () => {
    const listSpy = vi.spyOn(websiteModel, 'list').mockResolvedValue([
      {
        id: '33333333-3333-4333-8333-333333333304',
        name: 'Wikipedia',
        url: 'https://en.wikipedia.org',
        category: 'Educational',
        description: 'Free collaborative encyclopedia.',
        logoUrl: null,
        embedAllowed: true,
        isRecommended: true,
        isFavourite: false,
      },
    ]);

    const res = await request(app).get('/api/v1/websites?category=Educational&q=wiki');
    expect(res.status).toBe(200);
    expect(res.body.data.websites).toHaveLength(1);
    expect(res.body.data.websites[0].embedAllowed).toBe(true);
    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'Educational', query: 'wiki' }),
    );
  });

  it('requires auth for website bookmarking and validates target existence', async () => {
    const unauth = await request(app).post('/api/v1/websites/w1/favourite');
    expect(unauth.status).toBe(401);

    const token = mockAuthenticatedSession();
    vi.spyOn(websiteModel, 'findById').mockResolvedValue({
      id: 'w1',
      name: 'Wikipedia',
      url: 'https://en.wikipedia.org',
      category: 'Educational',
      description: 'Desc',
      logoUrl: null,
      embedAllowed: true,
      isRecommended: true,
      isFavourite: false,
    });
    const setSpy = vi.spyOn(websiteModel, 'setFavourite').mockResolvedValue();

    const ok = await request(app)
      .post('/api/v1/websites/w1/favourite')
      .set('Authorization', `Bearer ${token}`);

    expect(ok.status).toBe(200);
    expect(ok.body.data.favourite).toBe(true);
    expect(setSpy).toHaveBeenCalledWith('user-1111-2222', 'w1', true);
  });

  it('supports movies listing, watchlist updates, and watch history validation', async () => {
    vi.spyOn(mediaModel, 'listMovies').mockResolvedValue([
      {
        id: '11111111-1111-4111-8111-111111111101',
        title: 'Big Buck Bunny',
        slug: 'big-buck-bunny',
        description: 'Open animation',
        genre: 'Animation',
        releaseYear: 2008,
        durationSec: 596,
        thumbnailUrl: 'https://example.com/thumb.jpg',
        streamUrl: 'https://example.com/bbb.mp4',
        licenseType: 'creative_commons',
        isFeatured: true,
        inWatchlist: false,
      },
    ]);

    const listRes = await request(app).get('/api/v1/movies?genre=Animation');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.movies[0].title).toBe('Big Buck Bunny');

    const token = mockAuthenticatedSession();
    const badHistory = await request(app)
      .post('/api/v1/movies/11111111-1111-4111-8111-111111111101/history')
      .set('Authorization', `Bearer ${token}`)
      .send({ progressSec: -5 });

    expect(badHistory.status).toBe(400);
  });

  it('supports video playlists and rejects adding non-UUID videoId', async () => {
    const token = mockAuthenticatedSession();
    vi.spyOn(mediaModel, 'createPlaylist').mockResolvedValue({
      id: 'pl-1',
      title: 'Weekend Clips',
      isPublic: false,
      itemCount: 0,
    });

    const createRes = await request(app)
      .post('/api/v1/playlists')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Weekend Clips' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.playlist.title).toBe('Weekend Clips');

    const invalidItem = await request(app)
      .post('/api/v1/playlists/pl-1/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ videoId: 'not-a-uuid' });

    expect(invalidItem.status).toBe(400);
  });

  it('supports image collections and enforces collection ownership', async () => {
    const token = mockAuthenticatedSession();
    vi.spyOn(mediaModel, 'findImageById').mockResolvedValue({
      id: '44444444-4444-4444-8444-444444444401',
      title: 'Pillars of Creation',
      category: 'Space & Science',
      description: null,
      imageUrl: 'https://example.com/img.jpg',
      thumbnailUrl: 'https://example.com/thumb.jpg',
      width: 1600,
      height: 1200,
      downloadAllowed: true,
      isTrending: true,
      isFavourite: false,
    });
    vi.spyOn(mediaModel, 'addImageToCollection').mockResolvedValue(false);

    const forbiddenRes = await request(app)
      .post('/api/v1/collections/coll-other/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ imageId: '44444444-4444-4444-8444-444444444401' });

    expect(forbiddenRes.status).toBe(403);
  });

  it('uploads a movie file and streams byte ranges with 206 Partial Content', async () => {
    const token = mockAuthenticatedSession();
    let createdId = '';

    vi.spyOn(mediaModel, 'createMovie').mockImplementation(async (input) => {
      createdId = input.id;
      return {
        id: input.id,
        title: input.title,
        slug: input.slug,
        description: input.description,
        genre: input.genre,
        releaseYear: input.releaseYear ?? 2026,
        durationSec: 0,
        thumbnailUrl: input.thumbnailUrl,
        streamUrl: input.streamUrl,
        licenseType: input.licenseType ?? 'user_authorized',
        isFeatured: false,
        inWatchlist: false,
      };
    });

    const uploadRes = await request(app)
      .post('/api/v1/movies/upload')
      .set('Authorization', `Bearer ${token}`)
      .field('title', 'My Test Film')
      .field('genre', 'Sci-Fi')
      .attach('file', Buffer.from('0123456789ABCDEF'), {
        filename: 'test-film.mp4',
        contentType: 'video/mp4',
      });

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.data.movie.title).toBe('My Test Film');
    expect(uploadRes.body.data.movie.streamUrl).toBe(`/api/v1/movies/${createdId}/stream`);

    vi.spyOn(mediaModel, 'findMovieById').mockResolvedValue(uploadRes.body.data.movie);

    try {
      const rangeRes = await request(app)
        .get(`/api/v1/movies/${createdId}/stream`)
        .set('Range', 'bytes=0-3');

      expect(rangeRes.status).toBe(206);
      expect(rangeRes.headers['content-range']).toBe('bytes 0-3/16');
      expect(rangeRes.headers['accept-ranges']).toBe('bytes');
      expect(Buffer.from(rangeRes.body).toString('utf8')).toBe('0123');
    } finally {
      if (createdId) {
        await fs
          .unlink(path.resolve(process.cwd(), 'uploads', 'movies', `${createdId}.mp4`))
          .catch(() => {});
      }
    }
  });
});
