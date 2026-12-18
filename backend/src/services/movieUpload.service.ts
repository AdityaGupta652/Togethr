import fs from 'node:fs/promises';
import path from 'node:path';
import { mediaModel, type MovieDto } from '../models/media.model.js';
import { newUuid } from '../utils/crypto.js';
import { badRequest, notFound } from '../utils/errors.js';

export const MOVIE_UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'movies');

const MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/x-m4v',
  '.mkv': 'video/x-matroska',
};

const EXT_BY_MIME: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'video/x-m4v': '.m4v',
  'video/x-matroska': '.mkv',
};

export function resolveMovieExtension(originalName: string, mimeType: string): string | null {
  const ext = path.extname(originalName).toLowerCase();
  if (ext && ext in MIME_BY_EXT) return ext;
  const fromMime = EXT_BY_MIME[mimeType.toLowerCase()];
  return fromMime ?? null;
}

function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base || 'uploaded-movie';
}

export const movieUploadService = {
  async ensureUploadDir(): Promise<void> {
    await fs.mkdir(MOVIE_UPLOAD_ROOT, { recursive: true });
  },

  async removeTempFile(filePath?: string): Promise<void> {
    if (!filePath) return;
    await fs.unlink(filePath).catch(() => {});
  },

  async registerUploadedMovie(input: {
    movieId: string;
    filePath: string;
    title: string;
    description?: string;
    genre?: string;
    releaseYear?: number | null;
    durationSec?: number;
  }): Promise<MovieDto> {
    const cleanTitle = input.title.trim();
    if (!cleanTitle || cleanTitle.length > 160) {
      await this.removeTempFile(input.filePath);
      throw badRequest('Movie title must be between 1 and 160 characters');
    }

    const stats = await fs.stat(input.filePath).catch(() => null);
    if (!stats || stats.size === 0) {
      await this.removeTempFile(input.filePath);
      throw badRequest('Uploaded movie file is empty or missing');
    }

    const shortSuffix = input.movieId.slice(0, 8) || newUuid().slice(0, 8);
    return mediaModel.createMovie({
      id: input.movieId,
      title: cleanTitle,
      slug: `${slugifyTitle(cleanTitle)}-${shortSuffix}`,
      description:
        input.description?.trim() || 'User-uploaded movie shared for TOGETHR Watch Together.',
      genre: input.genre?.trim() || 'Uploaded',
      releaseYear: input.releaseYear ?? new Date().getFullYear(),
      durationSec: input.durationSec ?? 0,
      thumbnailUrl: '/icons/togethr-icon.svg',
      streamUrl: `/api/v1/movies/${encodeURIComponent(input.movieId)}/stream`,
      licenseType: 'user_authorized',
    });
  },

  async resolveStreamTarget(movieId: string): Promise<{
    filePath: string;
    fileSize: number;
    mimeType: string;
  }> {
    const movie = await mediaModel.findMovieById(movieId);
    if (!movie) {
      throw notFound('Movie not found');
    }

    const safeId = path.basename(movieId);
    if (safeId !== movieId || !/^[a-zA-Z0-9-]+$/.test(safeId)) {
      throw notFound('Movie stream not found');
    }

    for (const [ext, mimeType] of Object.entries(MIME_BY_EXT)) {
      const candidate = path.join(MOVIE_UPLOAD_ROOT, `${safeId}${ext}`);
      const stats = await fs.stat(candidate).catch(() => null);
      if (stats && stats.isFile()) {
        return { filePath: candidate, fileSize: stats.size, mimeType };
      }
    }

    throw notFound('Uploaded video file not found for this movie');
  },
};
