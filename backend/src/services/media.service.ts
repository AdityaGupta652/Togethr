import { mediaModel } from '../models/media.model.js';
import { forbidden, notFound } from '../utils/errors.js';

export const mediaService = {
  // Movies
  listMovies(filters: { query?: string; genre?: string; onlyWatchlist?: boolean; userId?: string }) {
    return mediaModel.listMovies(filters);
  },

  async getMovie(movieId: string, userId?: string) {
    const movie = await mediaModel.findMovieById(movieId, userId);
    if (!movie) throw notFound('Movie not found');
    return movie;
  },

  async setWatchlist(userId: string, movieId: string, saved: boolean) {
    const movie = await mediaModel.findMovieById(movieId);
    if (!movie) throw notFound('Movie not found');
    await mediaModel.setWatchlist(userId, movieId, saved);
    return { movieId, inWatchlist: saved };
  },

  async recordMovieProgress(
    userId: string,
    movieId: string,
    progressSec: number,
    completed: boolean,
  ) {
    const movie = await mediaModel.findMovieById(movieId);
    if (!movie) throw notFound('Movie not found');
    await mediaModel.recordWatchHistory({ userId, movieId, progressSec, completed });
    return { recorded: true };
  },

  // Videos & Playlists
  listVideos(filters: {
    query?: string;
    category?: string;
    onlyTrending?: boolean;
    onlyFavourites?: boolean;
    userId?: string;
  }) {
    return mediaModel.listVideos(filters);
  },

  async getVideo(videoId: string) {
    const video = await mediaModel.findVideoById(videoId);
    if (!video) throw notFound('Video not found');
    return video;
  },

  async setVideoFavourite(userId: string, videoId: string, favourite: boolean) {
    const video = await mediaModel.findVideoById(videoId);
    if (!video) throw notFound('Video not found');
    await mediaModel.setVideoFavourite(userId, videoId, favourite);
    return { videoId, favourite };
  },

  async recordVideoProgress(
    userId: string,
    videoId: string,
    progressSec: number,
    completed: boolean,
  ) {
    const video = await mediaModel.findVideoById(videoId);
    if (!video) throw notFound('Video not found');
    await mediaModel.recordWatchHistory({ userId, videoId, progressSec, completed });
    return { recorded: true };
  },

  listPlaylists(userId: string) {
    return mediaModel.listPlaylists(userId);
  },

  createPlaylist(userId: string, title: string, isPublic: boolean) {
    return mediaModel.createPlaylist(userId, title, isPublic);
  },

  async addVideoToPlaylist(userId: string, playlistId: string, videoId: string) {
    const video = await mediaModel.findVideoById(videoId);
    if (!video) throw notFound('Video not found');
    const ok = await mediaModel.addVideoToPlaylist(userId, playlistId, videoId);
    if (!ok) throw forbidden('Playlist not found or not owned by you');
    return { playlistId, videoId, added: true };
  },

  async removeVideoFromPlaylist(userId: string, playlistId: string, videoId: string) {
    const ok = await mediaModel.removeVideoFromPlaylist(userId, playlistId, videoId);
    if (!ok) throw forbidden('Playlist not found or not owned by you');
    return { playlistId, videoId, removed: true };
  },

  // Images & Collections
  listImages(filters: {
    query?: string;
    category?: string;
    onlyTrending?: boolean;
    onlyFavourites?: boolean;
    userId?: string;
  }) {
    return mediaModel.listImages(filters);
  },

  async getImage(imageId: string) {
    const image = await mediaModel.findImageById(imageId);
    if (!image) throw notFound('Image not found');
    return image;
  },

  async setImageFavourite(userId: string, imageId: string, favourite: boolean) {
    const image = await mediaModel.findImageById(imageId);
    if (!image) throw notFound('Image not found');
    await mediaModel.setImageFavourite(userId, imageId, favourite);
    return { imageId, favourite };
  },

  listCollections(userId: string) {
    return mediaModel.listCollections(userId);
  },

  createCollection(userId: string, title: string, isPublic: boolean) {
    return mediaModel.createCollection(userId, title, isPublic);
  },

  async addImageToCollection(userId: string, collectionId: string, imageId: string) {
    const image = await mediaModel.findImageById(imageId);
    if (!image) throw notFound('Image not found');
    const ok = await mediaModel.addImageToCollection(userId, collectionId, imageId);
    if (!ok) throw forbidden('Collection not found or not owned by you');
    return { collectionId, imageId, added: true };
  },

  async removeImageFromCollection(userId: string, collectionId: string, imageId: string) {
    const ok = await mediaModel.removeImageFromCollection(userId, collectionId, imageId);
    if (!ok) throw forbidden('Collection not found or not owned by you');
    return { collectionId, imageId, removed: true };
  },

  listHistory(userId: string, kind?: 'movie' | 'video') {
    return mediaModel.listWatchHistory(userId, kind);
  },
};
