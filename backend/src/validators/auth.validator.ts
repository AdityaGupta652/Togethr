import { z } from 'zod';

const usernameRegex = /^[a-zA-Z0-9_]{3,32}$/;

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password cannot exceed 128 characters'),
  username: z
    .string()
    .trim()
    .regex(usernameRegex, 'Username must be 3-32 characters using letters, numbers, or underscores'),
  displayName: z.string().trim().min(1, 'Display name is required').max(80),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
  deviceLabel: z.string().trim().max(120).optional(),
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(16, 'Invalid verification token'),
});

export const resendVerificationSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Invalid reset token'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password cannot exceed 128 characters'),
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(20, 'Google ID token is required'),
  deviceLabel: z.string().trim().max(120).optional(),
});
