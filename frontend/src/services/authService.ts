import { apiRequest } from './apiClient';
import type { AuthUser } from '@/types';

export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
  emailVerificationSent?: boolean;
}

export const authService = {
  register(payload: {
    email: string;
    password: string;
    username: string;
    displayName: string;
  }) {
    return apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },

  login(payload: { email: string; password: string; deviceLabel?: string }) {
    return apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },

  refresh() {
    return apiRequest<AuthResponse>('/auth/refresh', {
      method: 'POST',
      skipAuthRefresh: true,
    });
  },

  logout() {
    return apiRequest<{ loggedOut: boolean }>('/auth/logout', {
      method: 'POST',
      skipAuthRefresh: true,
    });
  },

  verifyEmail(token: string) {
    return apiRequest<{ verified: boolean }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
      skipAuthRefresh: true,
    });
  },

  resendVerification(email: string) {
    return apiRequest<{ message: string; delivered: boolean }>('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
      skipAuthRefresh: true,
    });
  },

  forgotPassword(email: string) {
    return apiRequest<{ message: string; delivered: boolean }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
      skipAuthRefresh: true,
    });
  },

  resetPassword(token: string, newPassword: string) {
    return apiRequest<{ reset: boolean }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
      skipAuthRefresh: true,
    });
  },
};
