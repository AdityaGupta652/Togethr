import { pool, type RowDataPacket } from '../config/database.js';
import { newUuid } from '../utils/crypto.js';

export interface MovieDto {
  id: string;
  title: string;
  slug: string;
  description: string;
  genre: string;
  releaseYear: number | null;
  durationSec: number;
  thumbnailUrl: string;
  streamUrl: string;
  licenseType: string;
  isFeatured: boolean;
  inWatchlist: boolean;
}

export interface VideoDto {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  creatorName: string;
  durationSec: number;
  thumbnailUrl: string;
  streamUrl: string;
  licenseType: string;
  isTrending: boolean;
  isFavourite: boolean;
}

export interface VideoPlaylistDto {
  id: string;
  title: string;
  isPublic: boolean;
  itemCount: number;
  videos?: VideoDto[];
}

export interface ImageDto {
  id: string;
  title: string;
  category: string;
  description: string | null;
  imageUrl: string;
  thumbnailUrl: string;
  width: number | null;
  height: number | null;
  downloadAllowed: boolean;
  isTrending: boolean;
  isFavourite: boolean;
}

export interface ImageCollectionDto {
  id: string;
  title: string;
  isPublic: boolean;
  itemCount: number;
  images?: ImageDto[];
}

export interface WatchHistoryDto {
  id: string;
  movieId: string | null;
  videoId: string | null;
  title: string;
  thumbnailUrl: string;
  progressSec: number;
  completed: boolean;
  watchedAt: string;
}

function mapMovieRow(r: RowDataPacket & Record<string, unknown>): MovieDto {
  return {
    id: String(r.id),
    title: String(r.title),
    slug: String(r.slug),
    description: String(r.description),
    genre: String(r.genre),
    releaseYear: r.release_year ? Number(r.release_year) : null,
    durationSec: Number(r.duration_sec),
    thumbnailUrl: String(r.thumbnail_url),
    streamUrl: String(r.stream_url),
    licenseType: String(r.license_type),
    isFeatured: Boolean(r.is_featured),
    inWatchlist: Boolean(r.in_watchlist),
  };
}

export const mediaModel = {
  // --------------------------------------------------------------------------
  // MOVIES
  // --------------------------------------------------------------------------
  async listMovies(filters: {
    query?: string;
    genre?: string;
    onlyWatchlist?: boolean;
    userId?: string;
  }): Promise<MovieDto[]> {
    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (filters.genre && filters.genre !== 'All') {
      conditions.push('m.genre = ?');
      params.push(filters.genre);
    }
    if (filters.query && filters.query.trim()) {
      const like = `%${filters.query.trim()}%`;
      conditions.push('(m.title LIKE ? OR m.description LIKE ? OR m.genre LIKE ?)');
      params.push(like, like, like);
    }

    const joinSql = filters.userId
      ? 'LEFT JOIN watchlists wl ON wl.movie_id = m.id AND wl.user_id = ?'
      : '';
    const selectWl = filters.userId
      ? 'CASE WHEN wl.movie_id IS NOT NULL THEN 1 ELSE 0 END AS in_watchlist'
      : '0 AS in_watchlist';
    const execParams = filters.userId ? [filters.userId, ...params] : params;

    if (filters.onlyWatchlist && filters.userId) {
      conditions.push('wl.movie_id IS NOT NULL');
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT m.*, ${selectWl}
       FROM movies m
       ${joinSql}
       ${whereSql}
       ORDER BY m.is_featured DESC, m.created_at DESC, m.title ASC`,
      execParams,
    );

    return rows.map(mapMovieRow);
  },

  async findMovieById(movieId: string, userId?: string): Promise<MovieDto | null> {
    const joinSql = userId
      ? 'LEFT JOIN watchlists wl ON wl.movie_id = m.id AND wl.user_id = ?'
      : '';
    const selectWl = userId
      ? 'CASE WHEN wl.movie_id IS NOT NULL THEN 1 ELSE 0 END AS in_watchlist'
      : '0 AS in_watchlist';
    const params = userId ? [userId, movieId] : [movieId];

    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT m.*, ${selectWl} FROM movies m ${joinSql} WHERE m.id = ? LIMIT 1`,
      params,
    );
    const r = rows[0];
    return r ? mapMovieRow(r) : null;
  },

  async createMovie(input: {
    id: string;
    title: string;
    slug: string;
    description: string;
    genre: string;
    releaseYear?: number | null;
    durationSec?: number;
    thumbnailUrl: string;
    streamUrl: string;
    licenseType?: string;
  }): Promise<MovieDto> {
    await pool.execute(
      `INSERT INTO movies (id, title, slug, description, genre, release_year, duration_sec, thumbnail_url, stream_url, license_type, is_featured)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        input.id,
        input.title,
        input.slug,
        input.description,
        input.genre,
        input.releaseYear ?? null,
        input.durationSec ?? 0,
        input.thumbnailUrl,
        input.streamUrl,
        input.licenseType ?? 'user_authorized',
      ],
    );
    const created = await this.findMovieById(input.id);
    if (!created) throw new Error('Failed to load created movie');
    return created;
  },

  async setWatchlist(userId: string, movieId: string, saved: boolean): Promise<void> {
    if (saved) {
      await pool.execute(`INSERT OR IGNORE INTO watchlists (user_id, movie_id) VALUES (?, ?)`, [
        userId,
        movieId,
      ]);
    } else {
      await pool.execute(`DELETE FROM watchlists WHERE user_id = ? AND movie_id = ?`, [
        userId,
        movieId,
      ]);
    }
  },

  // --------------------------------------------------------------------------
  // VIDEOS & PLAYLISTS
  // --------------------------------------------------------------------------
  async listVideos(filters: {
    query?: string;
    category?: string;
    onlyTrending?: boolean;
    onlyFavourites?: boolean;
    userId?: string;
  }): Promise<VideoDto[]> {
    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (filters.category && filters.category !== 'All') {
      conditions.push('v.category = ?');
      params.push(filters.category);
    }
    if (filters.onlyTrending) {
      conditions.push('v.is_trending = 1');
    }
    if (filters.query && filters.query.trim()) {
      const like = `%${filters.query.trim()}%`;
      conditions.push('(v.title LIKE ? OR v.description LIKE ? OR v.creator_name LIKE ?)');
      params.push(like, like, like);
    }

    const joinSql = filters.userId
      ? `LEFT JOIN user_favourites uf ON uf.target_type = 'video' AND uf.target_id = v.id AND uf.user_id = ?`
      : '';
    const selectFav = filters.userId
      ? 'CASE WHEN uf.id IS NOT NULL THEN 1 ELSE 0 END AS is_favourite'
      : '0 AS is_favourite';
    const execParams = filters.userId ? [filters.userId, ...params] : params;

    if (filters.onlyFavourites && filters.userId) {
      conditions.push('uf.id IS NOT NULL');
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT v.*, ${selectFav}
       FROM videos v
       ${joinSql}
       ${whereSql}
       ORDER BY v.is_trending DESC, v.created_at DESC`,
      execParams,
    );

    return rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      slug: String(r.slug),
      description: String(r.description),
      category: String(r.category),
      creatorName: String(r.creator_name),
      durationSec: Number(r.duration_sec),
      thumbnailUrl: String(r.thumbnail_url),
      streamUrl: String(r.stream_url),
      licenseType: String(r.license_type),
      isTrending: Boolean(r.is_trending),
      isFavourite: Boolean(r.is_favourite),
    }));
  },

  async findVideoById(videoId: string): Promise<VideoDto | null> {
    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT * FROM videos WHERE id = ? LIMIT 1`,
      [videoId],
    );
    const r = rows[0];
    if (!r) return null;
    return {
      id: String(r.id),
      title: String(r.title),
      slug: String(r.slug),
      description: String(r.description),
      category: String(r.category),
      creatorName: String(r.creator_name),
      durationSec: Number(r.duration_sec),
      thumbnailUrl: String(r.thumbnail_url),
      streamUrl: String(r.stream_url),
      licenseType: String(r.license_type),
      isTrending: Boolean(r.is_trending),
      isFavourite: false,
    };
  },

  async setVideoFavourite(userId: string, videoId: string, favourite: boolean): Promise<void> {
    if (favourite) {
      await pool.execute(
        `INSERT OR IGNORE INTO user_favourites (id, user_id, target_type, target_id) VALUES (?, ?, 'video', ?)`,
        [newUuid(), userId, videoId],
      );
    } else {
      await pool.execute(
        `DELETE FROM user_favourites WHERE user_id = ? AND target_type = 'video' AND target_id = ?`,
        [userId, videoId],
      );
    }
  },

  async listPlaylists(userId: string): Promise<VideoPlaylistDto[]> {
    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT vp.id, vp.title, vp.is_public, COUNT(vpi.video_id) AS item_count
       FROM video_playlists vp
       LEFT JOIN video_playlist_items vpi ON vpi.playlist_id = vp.id
       WHERE vp.user_id = ?
       GROUP BY vp.id
       ORDER BY vp.created_at DESC`,
      [userId],
    );

    return rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      isPublic: Boolean(r.is_public),
      itemCount: Number(r.item_count),
    }));
  },

  async createPlaylist(userId: string, title: string, isPublic: boolean): Promise<VideoPlaylistDto> {
    const id = newUuid();
    await pool.execute(
      `INSERT INTO video_playlists (id, user_id, title, is_public) VALUES (?, ?, ?, ?)`,
      [id, userId, title, isPublic ? 1 : 0],
    );
    return { id, title, isPublic, itemCount: 0 };
  },

  async addVideoToPlaylist(userId: string, playlistId: string, videoId: string): Promise<boolean> {
    const [owned] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM video_playlists WHERE id = ? AND user_id = ? LIMIT 1`,
      [playlistId, userId],
    );
    if (owned.length === 0) return false;

    await pool.execute(
      `INSERT OR IGNORE INTO video_playlist_items (playlist_id, video_id, sort_order) VALUES (?, ?, 0)`,
      [playlistId, videoId],
    );
    return true;
  },

  async removeVideoFromPlaylist(userId: string, playlistId: string, videoId: string): Promise<boolean> {
    const [owned] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM video_playlists WHERE id = ? AND user_id = ? LIMIT 1`,
      [playlistId, userId],
    );
    if (owned.length === 0) return false;

    await pool.execute(`DELETE FROM video_playlist_items WHERE playlist_id = ? AND video_id = ?`, [
      playlistId,
      videoId,
    ]);
    return true;
  },

  // --------------------------------------------------------------------------
  // IMAGES & COLLECTIONS
  // --------------------------------------------------------------------------
  async listImages(filters: {
    query?: string;
    category?: string;
    onlyTrending?: boolean;
    onlyFavourites?: boolean;
    userId?: string;
  }): Promise<ImageDto[]> {
    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (filters.category && filters.category !== 'All') {
      conditions.push('i.category = ?');
      params.push(filters.category);
    }
    if (filters.onlyTrending) {
      conditions.push('i.is_trending = 1');
    }
    if (filters.query && filters.query.trim()) {
      const like = `%${filters.query.trim()}%`;
      conditions.push('(i.title LIKE ? OR i.description LIKE ? OR i.category LIKE ?)');
      params.push(like, like, like);
    }

    const joinSql = filters.userId
      ? `LEFT JOIN user_favourites uf ON uf.target_type = 'image' AND uf.target_id = i.id AND uf.user_id = ?`
      : '';
    const selectFav = filters.userId
      ? 'CASE WHEN uf.id IS NOT NULL THEN 1 ELSE 0 END AS is_favourite'
      : '0 AS is_favourite';
    const execParams = filters.userId ? [filters.userId, ...params] : params;

    if (filters.onlyFavourites && filters.userId) {
      conditions.push('uf.id IS NOT NULL');
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT i.*, ${selectFav}
       FROM images i
       ${joinSql}
       ${whereSql}
       ORDER BY i.is_trending DESC, i.created_at DESC`,
      execParams,
    );

    return rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      category: String(r.category),
      description: r.description ? String(r.description) : null,
      imageUrl: String(r.image_url),
      thumbnailUrl: String(r.thumbnail_url),
      width: r.width ? Number(r.width) : null,
      height: r.height ? Number(r.height) : null,
      downloadAllowed: Boolean(r.download_allowed),
      isTrending: Boolean(r.is_trending),
      isFavourite: Boolean(r.is_favourite),
    }));
  },

  async findImageById(imageId: string): Promise<ImageDto | null> {
    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT * FROM images WHERE id = ? LIMIT 1`,
      [imageId],
    );
    const r = rows[0];
    if (!r) return null;
    return {
      id: String(r.id),
      title: String(r.title),
      category: String(r.category),
      description: r.description ? String(r.description) : null,
      imageUrl: String(r.image_url),
      thumbnailUrl: String(r.thumbnail_url),
      width: r.width ? Number(r.width) : null,
      height: r.height ? Number(r.height) : null,
      downloadAllowed: Boolean(r.download_allowed),
      isTrending: Boolean(r.is_trending),
      isFavourite: false,
    };
  },

  async setImageFavourite(userId: string, imageId: string, favourite: boolean): Promise<void> {
    if (favourite) {
      await pool.execute(
        `INSERT OR IGNORE INTO user_favourites (id, user_id, target_type, target_id) VALUES (?, ?, 'image', ?)`,
        [newUuid(), userId, imageId],
      );
    } else {
      await pool.execute(
        `DELETE FROM user_favourites WHERE user_id = ? AND target_type = 'image' AND target_id = ?`,
        [userId, imageId],
      );
    }
  },

  async listCollections(userId: string): Promise<ImageCollectionDto[]> {
    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT ic.id, ic.title, ic.is_public, COUNT(ici.image_id) AS item_count
       FROM image_collections ic
       LEFT JOIN image_collection_items ici ON ici.collection_id = ic.id
       WHERE ic.user_id = ?
       GROUP BY ic.id
       ORDER BY ic.created_at DESC`,
      [userId],
    );
    return rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      isPublic: Boolean(r.is_public),
      itemCount: Number(r.item_count),
    }));
  },

  async createCollection(
    userId: string,
    title: string,
    isPublic: boolean,
  ): Promise<ImageCollectionDto> {
    const id = newUuid();
    await pool.execute(
      `INSERT INTO image_collections (id, user_id, title, is_public) VALUES (?, ?, ?, ?)`,
      [id, userId, title, isPublic ? 1 : 0],
    );
    return { id, title, isPublic, itemCount: 0 };
  },

  async addImageToCollection(
    userId: string,
    collectionId: string,
    imageId: string,
  ): Promise<boolean> {
    const [owned] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM image_collections WHERE id = ? AND user_id = ? LIMIT 1`,
      [collectionId, userId],
    );
    if (owned.length === 0) return false;

    await pool.execute(
      `INSERT OR IGNORE INTO image_collection_items (collection_id, image_id) VALUES (?, ?)`,
      [collectionId, imageId],
    );
    return true;
  },

  async removeImageFromCollection(
    userId: string,
    collectionId: string,
    imageId: string,
  ): Promise<boolean> {
    const [owned] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM image_collections WHERE id = ? AND user_id = ? LIMIT 1`,
      [collectionId, userId],
    );
    if (owned.length === 0) return false;

    await pool.execute(
      `DELETE FROM image_collection_items WHERE collection_id = ? AND image_id = ?`,
      [collectionId, imageId],
    );
    return true;
  },

  // --------------------------------------------------------------------------
  // WATCH HISTORY (Movies & Videos)
  // --------------------------------------------------------------------------
  async recordWatchHistory(input: {
    userId: string;
    movieId?: string;
    videoId?: string;
    progressSec: number;
    completed: boolean;
  }): Promise<void> {
    const [existing] = await pool.execute<RowDataPacket[]>(
      input.movieId
        ? `SELECT id FROM watch_history WHERE user_id = ? AND movie_id = ? LIMIT 1`
        : `SELECT id FROM watch_history WHERE user_id = ? AND video_id = ? LIMIT 1`,
      [input.userId, input.movieId ?? input.videoId ?? null],
    );

    if (existing[0]?.id) {
      await pool.execute(
        `UPDATE watch_history SET progress_sec = ?, completed = ?, watched_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
        [input.progressSec, input.completed ? 1 : 0, existing[0].id],
      );
      return;
    }

    await pool.execute(
      `INSERT INTO watch_history (id, user_id, movie_id, video_id, progress_sec, completed)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        newUuid(),
        input.userId,
        input.movieId ?? null,
        input.videoId ?? null,
        input.progressSec,
        input.completed ? 1 : 0,
      ],
    );
  },

  async listWatchHistory(userId: string, kind?: 'movie' | 'video'): Promise<WatchHistoryDto[]> {
    const filterSql =
      kind === 'movie'
        ? 'AND wh.movie_id IS NOT NULL'
        : kind === 'video'
          ? 'AND wh.video_id IS NOT NULL'
          : '';

    const [rows] = await pool.execute<(RowDataPacket & Record<string, unknown>)[]>(
      `SELECT wh.id, wh.movie_id, wh.video_id, wh.progress_sec, wh.completed, wh.watched_at,
              COALESCE(m.title, v.title) AS title,
              COALESCE(m.thumbnail_url, v.thumbnail_url) AS thumbnail_url
       FROM watch_history wh
       LEFT JOIN movies m ON m.id = wh.movie_id
       LEFT JOIN videos v ON v.id = wh.video_id
       WHERE wh.user_id = ? ${filterSql}
       ORDER BY wh.watched_at DESC
       LIMIT 20`,
      [userId],
    );

    return rows.map((r) => ({
      id: String(r.id),
      movieId: r.movie_id ? String(r.movie_id) : null,
      videoId: r.video_id ? String(r.video_id) : null,
      title: String(r.title ?? ''),
      thumbnailUrl: String(r.thumbnail_url ?? ''),
      progressSec: Number(r.progress_sec),
      completed: Boolean(r.completed),
      watchedAt: new Date(String(r.watched_at)).toISOString(),
    }));
  },
};
