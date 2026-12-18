import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { mediaController } from '../controllers/media.controller.js';
import { optionalAuth, requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import {
  MOVIE_UPLOAD_ROOT,
  movieUploadService,
  resolveMovieExtension,
} from '../services/movieUpload.service.js';
import { newUuid } from '../utils/crypto.js';
import { badRequest } from '../utils/errors.js';
import {
  addCollectionItemSchema,
  addPlaylistItemSchema,
  createCollectionSchema,
  createPlaylistSchema,
  recordWatchProgressSchema,
} from '../validators/explore.validator.js';

const movieStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    movieUploadService
      .ensureUploadDir()
      .then(() => cb(null, MOVIE_UPLOAD_ROOT))
      .catch((err) => cb(err as Error, MOVIE_UPLOAD_ROOT));
  },
  filename: (_req, file, cb) => {
    const ext = resolveMovieExtension(file.originalname, file.mimetype);
    if (!ext) {
      cb(badRequest('Unsupported movie format. Allowed: .mp4, .webm, .mov, .m4v, .mkv'), '');
      return;
    }
    cb(null, `${newUuid()}${ext}`);
  },
});

const movieUpload = multer({
  storage: movieStorage,
  limits: {
    fileSize: Math.max(env.MAX_UPLOAD_MB, 500) * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (!resolveMovieExtension(file.originalname, file.mimetype)) {
      cb(badRequest('Unsupported movie format. Allowed: .mp4, .webm, .mov, .m4v, .mkv'));
      return;
    }
    cb(null, true);
  },
});

export const mediaRouter = Router();

// Movies
mediaRouter.get('/movies', optionalAuth, mediaController.listMovies);
mediaRouter.post('/movies/upload', requireAuth, movieUpload.single('file'), mediaController.uploadMovie);
mediaRouter.get('/movies/:id/stream', mediaController.streamMovie);
mediaRouter.get('/movies/:id', optionalAuth, mediaController.getMovie);
mediaRouter.post('/movies/:id/watchlist', requireAuth, mediaController.addToWatchlist);
mediaRouter.delete('/movies/:id/watchlist', requireAuth, mediaController.removeFromWatchlist);
mediaRouter.post(
  '/movies/:id/history',
  requireAuth,
  validateBody(recordWatchProgressSchema),
  mediaController.recordMovieHistory,
);

// Videos & Playlists
mediaRouter.get('/videos', optionalAuth, mediaController.listVideos);
mediaRouter.get('/videos/:id', optionalAuth, mediaController.getVideo);
mediaRouter.post('/videos/:id/favourite', requireAuth, mediaController.favouriteVideo);
mediaRouter.delete('/videos/:id/favourite', requireAuth, mediaController.unfavouriteVideo);
mediaRouter.post(
  '/videos/:id/history',
  requireAuth,
  validateBody(recordWatchProgressSchema),
  mediaController.recordVideoHistory,
);

mediaRouter.get('/playlists', requireAuth, mediaController.listPlaylists);
mediaRouter.post(
  '/playlists',
  requireAuth,
  validateBody(createPlaylistSchema),
  mediaController.createPlaylist,
);
mediaRouter.post(
  '/playlists/:id/items',
  requireAuth,
  validateBody(addPlaylistItemSchema),
  mediaController.addPlaylistItem,
);
mediaRouter.delete('/playlists/:id/items/:videoId', requireAuth, mediaController.removePlaylistItem);

// Images & Collections
mediaRouter.get('/images', optionalAuth, mediaController.listImages);
mediaRouter.get('/images/:id', optionalAuth, mediaController.getImage);
mediaRouter.post('/images/:id/favourite', requireAuth, mediaController.favouriteImage);
mediaRouter.delete('/images/:id/favourite', requireAuth, mediaController.unfavouriteImage);

mediaRouter.get('/collections', requireAuth, mediaController.listCollections);
mediaRouter.post(
  '/collections',
  requireAuth,
  validateBody(createCollectionSchema),
  mediaController.createCollection,
);
mediaRouter.post(
  '/collections/:id/items',
  requireAuth,
  validateBody(addCollectionItemSchema),
  mediaController.addCollectionItem,
);
mediaRouter.delete(
  '/collections/:id/items/:imageId',
  requireAuth,
  mediaController.removeCollectionItem,
);

// Watch history
mediaRouter.get('/history', requireAuth, mediaController.listHistory);
