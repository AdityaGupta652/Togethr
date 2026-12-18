import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env.js';
import { sessionModel } from '../models/session.model.js';
import {
  toAuthenticatedUserDto,
  userModel,
  type AuthenticatedUserDto,
} from '../models/user.model.js';
import {
  generateOpaqueToken,
  hashPassword,
  newUuid,
  sha256Hex,
  verifyPassword,
} from '../utils/crypto.js';
import {
  badRequest,
  conflict,
  serviceUnavailable,
  unauthorized,
} from '../utils/errors.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';
import { sendPasswordResetEmail, sendVerificationEmail } from './email.service.js';

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const VERIFY_EMAIL_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

export interface SessionMeta {
  deviceLabel?: string;
  userAgent?: string;
  ipAddress?: string;
}

export interface AuthTokenBundle {
  user: AuthenticatedUserDto;
  accessToken: string;
  refreshToken: string;
  emailVerificationSent?: boolean;
}

async function issueSessionTokens(
  userId: string,
  email: string,
  meta: SessionMeta,
): Promise<{ accessToken: string; refreshToken: string; sessionId: string }> {
  const sessionId = newUuid();
  const refreshToken = signRefreshToken({ sub: userId, sessionId });
  const accessToken = signAccessToken({ sub: userId, sessionId, email });

  await sessionModel.createSession({
    id: sessionId,
    userId,
    refreshTokenHash: sha256Hex(refreshToken),
    deviceLabel: meta.deviceLabel ?? null,
    userAgent: meta.userAgent ?? null,
    ipAddress: meta.ipAddress ?? null,
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });

  await userModel.updateLastSeen(userId);
  return { accessToken, refreshToken, sessionId };
}

export const authService = {
  async register(
    input: { email: string; password: string; username: string; displayName: string },
    meta: SessionMeta,
  ): Promise<AuthTokenBundle> {
    const existingEmail = await userModel.findByEmail(input.email);
    if (existingEmail) {
      throw conflict('An account with this email already exists');
    }

    const existingUsername = await userModel.findByUsername(input.username);
    if (existingUsername) {
      throw conflict('This username is already taken');
    }

    const passwordHash = await hashPassword(input.password);
    const userId = await userModel.createUserWithProfile({
      email: input.email,
      passwordHash,
      username: input.username,
      displayName: input.displayName,
      isEmailVerified: false,
      oauthProvider: 'local',
    });

    const rawVerifyToken = generateOpaqueToken(32);
    await sessionModel.createEmailVerificationToken(
      userId,
      sha256Hex(rawVerifyToken),
      new Date(Date.now() + VERIFY_EMAIL_TTL_MS),
    );

    const emailResult = await sendVerificationEmail(input.email, rawVerifyToken);
    const createdUser = await userModel.findById(userId);
    if (!createdUser) {
      throw new Error('Failed to load newly created user');
    }

    const { accessToken, refreshToken } = await issueSessionTokens(
      createdUser.id,
      createdUser.email,
      meta,
    );

    return {
      user: toAuthenticatedUserDto(createdUser),
      accessToken,
      refreshToken,
      emailVerificationSent: emailResult.delivered,
    };
  },

  async login(
    input: { email: string; password: string },
    meta: SessionMeta,
  ): Promise<AuthTokenBundle> {
    const user = await userModel.findByEmail(input.email);
    if (!user || !user.password_hash) {
      throw unauthorized('Invalid email or password');
    }

    const valid = await verifyPassword(input.password, user.password_hash);
    if (!valid) {
      throw unauthorized('Invalid email or password');
    }

    const { accessToken, refreshToken } = await issueSessionTokens(user.id, user.email, meta);
    return {
      user: toAuthenticatedUserDto(user),
      accessToken,
      refreshToken,
    };
  },

  async refresh(rawRefreshToken: string): Promise<AuthTokenBundle> {
    let payload;
    try {
      payload = verifyRefreshToken(rawRefreshToken);
    } catch {
      throw unauthorized('Invalid or expired refresh token');
    }

    const session = await sessionModel.findActiveById(payload.sessionId);
    if (!session || session.user_id !== payload.sub) {
      throw unauthorized('Session is no longer active');
    }

    if (session.refresh_token_hash !== sha256Hex(rawRefreshToken)) {
      await sessionModel.revokeSession(session.id, session.user_id);
      throw unauthorized('Refresh token reuse detected; session revoked');
    }

    const user = await userModel.findById(payload.sub);
    if (!user) {
      throw unauthorized('User account not found');
    }

    const newRefreshToken = signRefreshToken({ sub: user.id, sessionId: session.id });
    const newAccessToken = signAccessToken({
      sub: user.id,
      sessionId: session.id,
      email: user.email,
    });

    await sessionModel.rotateRefreshToken(
      session.id,
      sha256Hex(newRefreshToken),
      new Date(Date.now() + REFRESH_TTL_MS),
    );
    await userModel.updateLastSeen(user.id);

    return {
      user: toAuthenticatedUserDto(user),
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    };
  },

  async logout(sessionId: string, userId: string): Promise<void> {
    await sessionModel.revokeSession(sessionId, userId);
  },

  async verifyEmail(rawToken: string): Promise<void> {
    const userId = await sessionModel.consumeEmailVerificationToken(sha256Hex(rawToken));
    if (!userId) {
      throw badRequest('Verification token is invalid or has expired');
    }
    await userModel.markEmailVerified(userId);
  },

  async resendVerification(email: string): Promise<{ delivered: boolean }> {
    const user = await userModel.findByEmail(email);
    if (!user || user.is_email_verified) {
      return { delivered: false };
    }
    const rawVerifyToken = generateOpaqueToken(32);
    await sessionModel.createEmailVerificationToken(
      user.id,
      sha256Hex(rawVerifyToken),
      new Date(Date.now() + VERIFY_EMAIL_TTL_MS),
    );
    const result = await sendVerificationEmail(user.email, rawVerifyToken);
    return { delivered: result.delivered };
  },

  async forgotPassword(email: string): Promise<{ delivered: boolean }> {
    const user = await userModel.findByEmail(email);
    if (!user) {
      return { delivered: false };
    }
    const rawToken = generateOpaqueToken(32);
    await sessionModel.createPasswordResetToken(
      user.id,
      sha256Hex(rawToken),
      new Date(Date.now() + PASSWORD_RESET_TTL_MS),
    );
    const result = await sendPasswordResetEmail(user.email, rawToken);
    return { delivered: result.delivered };
  },

  async resetPassword(rawToken: string, newPassword: string): Promise<void> {
    const userId = await sessionModel.consumePasswordResetToken(sha256Hex(rawToken));
    if (!userId) {
      throw badRequest('Password reset token is invalid or has expired');
    }
    const passwordHash = await hashPassword(newPassword);
    await userModel.updatePasswordHash(userId, passwordHash);
    await sessionModel.revokeAllUserSessions(userId);
  },

  async loginWithGoogle(idToken: string, meta: SessionMeta): Promise<AuthTokenBundle> {
    if (!env.GOOGLE_CLIENT_ID) {
      throw serviceUnavailable(
        'Google OAuth is not configured on this server (missing GOOGLE_CLIENT_ID)',
      );
    }

    const client = new OAuth2Client(env.GOOGLE_CLIENT_ID);
    const ticket = await client.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.sub || !payload.email) {
      throw unauthorized('Invalid Google ID token');
    }

    let user = await userModel.findByOAuth('google', payload.sub);
    if (!user) {
      const emailOwner = await userModel.findByEmail(payload.email.toLowerCase());
      if (emailOwner) {
        user = emailOwner;
      } else {
        const baseHandle = (payload.email.split('@')[0] || 'togethr_user')
          .replace(/[^a-zA-Z0-9_]/g, '_')
          .slice(0, 22);
        const uniqueUsername = `${baseHandle}_${generateOpaqueToken(2)}`;
        const userId = await userModel.createUserWithProfile({
          email: payload.email.toLowerCase(),
          passwordHash: null,
          username: uniqueUsername,
          displayName: payload.name || baseHandle,
          isEmailVerified: Boolean(payload.email_verified),
          oauthProvider: 'google',
          oauthProviderId: payload.sub,
          avatarUrl: payload.picture ?? null,
        });
        user = await userModel.findById(userId);
      }
    }

    if (!user) {
      throw new Error('Unable to provision Google OAuth user');
    }

    const { accessToken, refreshToken } = await issueSessionTokens(user.id, user.email, meta);
    return {
      user: toAuthenticatedUserDto(user),
      accessToken,
      refreshToken,
    };
  },
};
