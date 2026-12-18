import { z } from 'zod';

const privacyLevel = z.enum(['everyone', 'friends', 'nobody']);

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_]{3,32}$/, 'Username must be 3-32 characters (letters, numbers, _)')
    .optional(),
  bio: z.string().trim().max(280).nullable().optional(),
  avatarUrl: z.string().trim().url().max(512).nullable().optional(),
});

export const updatePrivacySchema = z.object({
  privacyOnlineStatus: privacyLevel.optional(),
  privacyWatchHistory: privacyLevel.optional(),
  privacyWatchlist: privacyLevel.optional(),
  allowFriendRequests: z.boolean().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128, 'Password cannot exceed 128 characters'),
});
