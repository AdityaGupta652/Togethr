import { z } from 'zod';

export const createRoomSchema = z
  .object({
    name: z.string().trim().min(2, 'Room name must be at least 2 characters').max(120),
    movieId: z.string().uuid().nullable().optional(),
    videoId: z.string().uuid().nullable().optional(),
    sharedWebsiteUrl: z
      .string()
      .trim()
      .url('Please enter a valid http/https URL')
      .max(1024)
      .nullable()
      .optional(),
    isPrivate: z.boolean().optional().default(true),
    hostOnlyControls: z.boolean().optional().default(true),
  })
  .refine((data) => Boolean(data.movieId || data.videoId || data.sharedWebsiteUrl), {
    message: 'Select a movie, a video, or a shared website URL for the room',
  });

export const updateRoomPermissionsSchema = z.object({
  hostOnlyControls: z.boolean(),
});

export const inviteFriendsSchema = z.object({
  friendIds: z.array(z.string().uuid()).min(1).max(25),
});

export const createRoomMessageSchema = z.object({
  content: z.string().trim().min(1).max(1000),
  sharedUrl: z.string().trim().url().max(1024).nullable().optional(),
});

export const toggleRoomReactionSchema = z.object({
  emoji: z.string().trim().min(1).max(16),
});

export const updateRoomSourceSchema = z
  .object({
    movieId: z.string().uuid().nullable().optional(),
    videoId: z.string().uuid().nullable().optional(),
    sharedWebsiteUrl: z.string().trim().url().max(1024).nullable().optional(),
  })
  .refine((d) => Boolean(d.movieId || d.videoId || d.sharedWebsiteUrl), {
    message: 'Select a movie, video, or website URL',
  });
