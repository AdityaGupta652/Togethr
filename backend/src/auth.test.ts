import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import { sessionModel, type SessionRow } from './models/session.model.js';
import { userModel, type UserWithProfileRow } from './models/user.model.js';
import { hashPassword, sha256Hex, verifyPassword } from './utils/crypto.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from './utils/jwt.js';

function makeFakeUser(overrides: Partial<UserWithProfileRow> = {}): UserWithProfileRow {
  return {
    id: 'user-1111-2222',
    email: 'alex@customdomain.org',
    password_hash: null,
    is_email_verified: 0,
    email_verified_at: null,
    oauth_provider: 'local',
    oauth_provider_id: null,
    account_status: 'active',
    last_seen_at: new Date(),
    created_at: new Date(),
    username: 'alex_rivera',
    display_name: 'Alex Rivera',
    avatar_url: null,
    bio: null,
    privacy_online_status: 'friends',
    privacy_watch_history: 'friends',
    privacy_watchlist: 'friends',
    allow_friend_requests: 1,
    ...overrides,
  };
}

describe('Phase 2 Crypto & JWT Helpers', () => {
  it('hashes passwords securely and never matches plaintext directly', async () => {
    const hash = await hashPassword('StrongPass!2026');
    expect(hash).not.toBe('StrongPass!2026');
    expect(hash.startsWith('$2')).toBe(true);
    expect(await verifyPassword('StrongPass!2026', hash)).toBe(true);
    expect(await verifyPassword('WrongPass!2026', hash)).toBe(false);
  });

  it('separates access and refresh JWT token types', () => {
    const access = signAccessToken({ sub: 'u1', sessionId: 's1', email: 'a@b.com' });
    const refresh = signRefreshToken({ sub: 'u1', sessionId: 's1' });

    expect(verifyAccessToken(access).sub).toBe('u1');
    expect(verifyRefreshToken(refresh).sessionId).toBe('s1');
    expect(() => verifyAccessToken(refresh)).toThrow();
    expect(() => verifyRefreshToken(access)).toThrow();
  });
});

describe('Phase 2 Auth & User Routes', () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('allows open registration with any valid email domain', async () => {
    const createdUser = makeFakeUser({ email: 'maya@proton.me', username: 'maya_test' });

    vi.spyOn(userModel, 'findByEmail').mockResolvedValue(null);
    vi.spyOn(userModel, 'findByUsername').mockResolvedValue(null);
    vi.spyOn(userModel, 'createUserWithProfile').mockResolvedValue(createdUser.id);
    vi.spyOn(userModel, 'findById').mockResolvedValue(createdUser);
    vi.spyOn(userModel, 'updateLastSeen').mockResolvedValue();
    vi.spyOn(sessionModel, 'createEmailVerificationToken').mockResolvedValue();
    vi.spyOn(sessionModel, 'createSession').mockResolvedValue('session-1');

    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'Maya@Proton.me',
      password: 'Password123!',
      username: 'maya_test',
      displayName: 'Maya',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('maya@proton.me');
    expect(res.body.data.accessToken).toBeTypeOf('string');
    expect(res.headers['set-cookie']?.[0]).toContain('togethr_refresh_token=');
  });

  it('rejects invalid email and short passwords on registration', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'not-an-email',
      password: '123',
      username: 'ab',
      displayName: '',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });

  it('rejects login with invalid credentials', async () => {
    const passwordHash = await hashPassword('CorrectPass123!');
    vi.spyOn(userModel, 'findByEmail').mockResolvedValue(makeFakeUser({ password_hash: passwordHash }));

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'alex@customdomain.org',
      password: 'WrongPassword!',
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('protects GET /api/v1/users/me and accepts valid session token', async () => {
    const unauth = await request(app).get('/api/v1/users/me');
    expect(unauth.status).toBe(401);

    const fakeUser = makeFakeUser();
    const token = signAccessToken({
      sub: fakeUser.id,
      sessionId: 'sess-active-1',
      email: fakeUser.email,
    });

    vi.spyOn(sessionModel, 'findActiveById').mockResolvedValue({
      id: 'sess-active-1',
      user_id: fakeUser.id,
      refresh_token_hash: sha256Hex('dummy'),
      device_label: 'Test',
      user_agent: null,
      ip_address: null,
      expires_at: new Date(Date.now() + 60_000),
      revoked_at: null,
      last_used_at: new Date(),
      created_at: new Date(),
    } satisfies SessionRow);
    vi.spyOn(userModel, 'findById').mockResolvedValue(fakeUser);

    const authed = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`);

    expect(authed.status).toBe(200);
    expect(authed.body.data.user.username).toBe('alex_rivera');
  });

  it('verifies email tokens and handles expired/invalid tokens', async () => {
    vi.spyOn(sessionModel, 'consumeEmailVerificationToken').mockResolvedValueOnce('user-1111-2222');
    const markSpy = vi.spyOn(userModel, 'markEmailVerified').mockResolvedValue();

    const okRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: 'a'.repeat(32) });

    expect(okRes.status).toBe(200);
    expect(markSpy).toHaveBeenCalledWith('user-1111-2222');

    vi.spyOn(sessionModel, 'consumeEmailVerificationToken').mockResolvedValueOnce(null);
    const badRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: 'b'.repeat(32) });

    expect(badRes.status).toBe(400);
  });

  it('resets password and revokes all user sessions', async () => {
    vi.spyOn(sessionModel, 'consumePasswordResetToken').mockResolvedValue('user-1111-2222');
    const hashSpy = vi.spyOn(userModel, 'updatePasswordHash').mockResolvedValue();
    const revokeSpy = vi.spyOn(sessionModel, 'revokeAllUserSessions').mockResolvedValue();

    const res = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: 'c'.repeat(32), newPassword: 'NewSecurePassword!99' });

    expect(res.status).toBe(200);
    expect(hashSpy).toHaveBeenCalledTimes(1);
    expect(revokeSpy).toHaveBeenCalledWith('user-1111-2222');
  });
});
