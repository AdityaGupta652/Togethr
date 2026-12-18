import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { mediaService } from '../services/media.service.js';
import { movieUploadService } from '../services/movieUpload.service.js';
import { badRequest, unauthorized } from '../utils/errors.js';

export const mediaController = {
  // Movies
  async listMovies(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const movies = await mediaService.listMovies({
        query: typeof req.query.q === 'string' ? req.query.q : undefined,
        genre: typeof req.query.genre === 'string' ? req.query.genre : undefined,
        onlyWatchlist: req.query.watchlist === 'true',
        userId: req.auth?.userId,
      });
      res.json({ success: true, data: { movies } });
    } catch (err) {
      next(err);
    }
  },

  async getMovie(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const movie = await mediaService.getMovie(String(req.params.id), req.auth?.userId);
      res.json({ success: true, data: { movie } });
    } catch (err) {
      next(err);
    }
  },

  async uploadMovie(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        await movieUploadService.removeTempFile(req.file?.path);
        next(unauthorized());
        return;
      }
      if (!req.file) {
        next(badRequest('Please select a video file (.mp4, .webm, .mov, .m4v, .mkv) to upload'));
        return;
      }

      const ext = path.extname(req.file.filename);
      const movieId = ext ? req.file.filename.slice(0, -ext.length) : req.file.filename;
      const rawYear = Number(req.body?.releaseYear);
      const releaseYear =
        Number.isInteger(rawYear) && rawYear >= 1900 && rawYear <= 2100 ? rawYear : undefined;

      const movie = await movieUploadService.registerUploadedMovie({
        movieId,
        filePath: req.file.path,
        title: typeof req.body?.title === 'string' ? req.body.title : path.parse(req.file.originalname).name,
        description: typeof req.body?.description === 'string' ? req.body.description : undefined,
        genre: typeof req.body?.genre === 'string' ? req.body.genre : undefined,
        releaseYear,
      });

      res.status(201).json({ success: true, data: { movie } });
    } catch (err) {
      await movieUploadService.removeTempFile(req.file?.path);
      next(err);
    }
  },

  async streamMovie(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { filePath, fileSize, mimeType } = await movieUploadService.resolveStreamTarget(
        String(req.params.id),
      );

      const rangeHeader = req.headers.range;
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', mimeType);

      if (!rangeHeader) {
        res.status(200);
        res.setHeader('Content-Length', String(fileSize));
        const stream = fs.createReadStream(filePath);
        req.on('close', () => stream.destroy());
        stream.pipe(res);
        return;
      }

      const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader.trim());
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }

      const start = Number(match[1]);
      const requestedEnd = match[2] ? Number(match[2]) : fileSize - 1;
      const end = Math.min(requestedEnd, fileSize - 1);

      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }

      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
      res.setHeader('Content-Length', String(end - start + 1));
      const stream = fs.createReadStream(filePath, { start, end });
      req.on('close', () => stream.destroy());
      stream.pipe(res);
    } catch (err) {
      next(err);
    }
  },

  async addToWatchlist(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await mediaService.setWatchlist(req.auth.userId, String(req.params.id), true);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async removeFromWatchlist(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await mediaService.setWatchlist(
        req.auth.userId,
        String(req.params.id),
        false,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async recordMovieHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await mediaService.recordMovieProgress(
        req.auth.userId,
        String(req.params.id),
        req.body.progressSec,
        req.body.completed,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  // Videos & Playlists
  async listVideos(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const videos = await mediaService.listVideos({
        query: typeof req.query.q === 'string' ? req.query.q : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        onlyTrending: req.query.trending === 'true',
        onlyFavourites: req.query.favourites === 'true',
        userId: req.auth?.userId,
      });
      res.json({ success: true, data: { videos } });
    } catch (err) {
      next(err);
    }
  },

  async getVideo(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const video = await mediaService.getVideo(String(req.params.id));
      res.json({ success: true, data: { video } });
    } catch (err) {
      next(err);
    }
  },

  async favouriteVideo(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await mediaService.setVideoFavourite(
        req.auth.userId,
        String(req.params.id),
        true,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async unfavouriteVideo(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await mediaService.setVideoFavourite(
        req.auth.userId,
        String(req.params.id),
        false,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async recordVideoHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await mediaService.recordVideoProgress(
        req.auth.userId,
        String(req.params.id),
        req.body.progressSec,
        req.body.completed,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async listPlaylists(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const playlists = await mediaService.listPlaylists(req.auth.userId);
      res.json({ success: true, data: { playlists } });
    } catch (err) {
      next(err);
    }
  },

  async createPlaylist(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const playlist = await mediaService.createPlaylist(
        req.auth.userId,
        req.body.title,
        req.body.isPublic,
      );
      res.status(201).json({ success: true, data: { playlist } });
    } catch (err) {
      next(err);
    }
  },

  async addPlaylistItem(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await mediaService.addVideoToPlaylist(
        req.auth.userId,
        String(req.params.id),
        req.body.videoId,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async removePlaylistItem(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await mediaService.removeVideoFromPlaylist(
        req.auth.userId,
        String(req.params.id),
        String(req.params.videoId),
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  // Images & Collections
  async listImages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const images = await mediaService.listImages({
        query: typeof req.query.q === 'string' ? req.query.q : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        onlyTrending: req.query.trending === 'true',
        onlyFavourites: req.query.favourites === 'true',
        userId: req.auth?.userId,
      });
      res.json({ success: true, data: { images } });
    } catch (err) {
      next(err);
    }
  },

  async getImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const image = await mediaService.getImage(String(req.params.id));
      res.json({ success: true, data: { image } });
    } catch (err) {
      next(err);
    }
  },

  async favouriteImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await mediaService.setImageFavourite(
        req.auth.userId,
        String(req.params.id),
        true,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async unfavouriteImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await mediaService.setImageFavourite(
        req.auth.userId,
        String(req.params.id),
        false,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async listCollections(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const collections = await mediaService.listCollections(req.auth.userId);
      res.json({ success: true, data: { collections } });
    } catch (err) {
      next(err);
    }
  },

  async createCollection(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const collection = await mediaService.createCollection(
        req.auth.userId,
        req.body.title,
        req.body.isPublic,
      );
      res.status(201).json({ success: true, data: { collection } });
    } catch (err) {
      next(err);
    }
  },

  async addCollectionItem(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await mediaService.addImageToCollection(
        req.auth.userId,
        String(req.params.id),
        req.body.imageId,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async removeCollectionItem(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const result = await mediaService.removeImageFromCollection(
        req.auth.userId,
        String(req.params.id),
        String(req.params.imageId),
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async listHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }
      const kind =
        req.query.kind === 'movie' || req.query.kind === 'video' ? req.query.kind : undefined;
      const history = await mediaService.listHistory(req.auth.userId, kind);
      res.json({ success: true, data: { history } });
    } catch (err) {
      next(err);
    }
  },
};
