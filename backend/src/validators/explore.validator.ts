import { z } from 'zod';

export const createPlaylistSchema = z.object({
  title: z.string().trim().min(1, 'Playlist title is required').max(120),
  isPublic: z.boolean().optional().default(false),
});

export const addPlaylistItemSchema = z.object({
  videoId: z.string().uuid('Valid videoId is required'),
});

export const createCollectionSchema = z.object({
  title: z.string().trim().min(1, 'Collection title is required').max(120),
  isPublic: z.boolean().optional().default(false),
});

export const addCollectionItemSchema = z.object({
  imageId: z.string().uuid('Valid imageId is required'),
});

export const recordWatchProgressSchema = z.object({
  progressSec: z.number().int().min(0).max(86400),
  completed: z.boolean().optional().default(false),
});

export const createWebsiteSubmissionSchema = z.object({
  name: z.string().trim().min(2).max(120),
  url: z
    .string()
    .trim()
    .url('Please enter a valid http/https URL')
    .refine((val) => val.startsWith('https://') || val.startsWith('http://'), {
      message: 'Only HTTP/HTTPS URLs are supported',
    }),
  category: z.enum([
    'Movies & Entertainment',
    'Music',
    'Gaming',
    'Educational',
    'Video Platforms',
    'Interactive',
    'Other',
  ]),
  description: z.string().trim().min(5).max(320),
});
