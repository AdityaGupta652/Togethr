import { apiRequest, apiUploadFormData } from './apiClient';
import type {
  ImageCollection,
  ImageItem,
  MovieItem,
  VideoItem,
  VideoPlaylist,
  WatchHistoryItem,
} from '@/types';

export const mediaService = {
  // Movies
  listMovies(params: { q?: string; genre?: string; watchlist?: boolean } = {}) {
    const search = new URLSearchParams();
    if (params.q) search.set('q', params.q);
    if (params.genre && params.genre !== 'All') search.set('genre', params.genre);
    if (params.watchlist) search.set('watchlist', 'true');
    const qs = search.toString();
    return apiRequest<{ movies: MovieItem[] }>(`/movies${qs ? `?${qs}` : ''}`);
  },

  setWatchlist(movieId: string, saved: boolean) {
    return apiRequest<{ movieId: string; inWatchlist: boolean }>(
      `/movies/${encodeURIComponent(movieId)}/watchlist`,
      { method: saved ? 'POST' : 'DELETE' },
    );
  },

  recordMovieProgress(movieId: string, progressSec: number, completed = false) {
    return apiRequest<{ recorded: boolean }>(`/movies/${encodeURIComponent(movieId)}/history`, {
      method: 'POST',
      body: JSON.stringify({ progressSec, completed }),
    });
  },

  uploadMovie(
    payload: {
      file: File;
      title: string;
      genre?: string;
      description?: string;
      releaseYear?: number;
    },
    onProgress?: (percent: number) => void,
  ) {
    const fd = new FormData();
    fd.append('file', payload.file);
    fd.append('title', payload.title);
    if (payload.genre) fd.append('genre', payload.genre);
    if (payload.description) fd.append('description', payload.description);
    if (payload.releaseYear) fd.append('releaseYear', String(payload.releaseYear));
    return apiUploadFormData<{ movie: MovieItem }>('/movies/upload', fd, onProgress);
  },

  // Videos & Playlists
  listVideos(params: {
    q?: string;
    category?: string;
    trending?: boolean;
    favourites?: boolean;
  } = {}) {
    const search = new URLSearchParams();
    if (params.q) search.set('q', params.q);
    if (params.category && params.category !== 'All') search.set('category', params.category);
    if (params.trending) search.set('trending', 'true');
    if (params.favourites) search.set('favourites', 'true');
    const qs = search.toString();
    return apiRequest<{ videos: VideoItem[] }>(`/videos${qs ? `?${qs}` : ''}`);
  },

  setVideoFavourite(videoId: string, favourite: boolean) {
    return apiRequest<{ videoId: string; favourite: boolean }>(
      `/videos/${encodeURIComponent(videoId)}/favourite`,
      { method: favourite ? 'POST' : 'DELETE' },
    );
  },

  recordVideoProgress(videoId: string, progressSec: number, completed = false) {
    return apiRequest<{ recorded: boolean }>(`/videos/${encodeURIComponent(videoId)}/history`, {
      method: 'POST',
      body: JSON.stringify({ progressSec, completed }),
    });
  },

  listPlaylists() {
    return apiRequest<{ playlists: VideoPlaylist[] }>('/playlists');
  },

  createPlaylist(title: string, isPublic = false) {
    return apiRequest<{ playlist: VideoPlaylist }>('/playlists', {
      method: 'POST',
      body: JSON.stringify({ title, isPublic }),
    });
  },

  addVideoToPlaylist(playlistId: string, videoId: string) {
    return apiRequest<{ added: boolean }>(`/playlists/${encodeURIComponent(playlistId)}/items`, {
      method: 'POST',
      body: JSON.stringify({ videoId }),
    });
  },

  // Images & Collections
  listImages(params: {
    q?: string;
    category?: string;
    trending?: boolean;
    favourites?: boolean;
  } = {}) {
    const search = new URLSearchParams();
    if (params.q) search.set('q', params.q);
    if (params.category && params.category !== 'All') search.set('category', params.category);
    if (params.trending) search.set('trending', 'true');
    if (params.favourites) search.set('favourites', 'true');
    const qs = search.toString();
    return apiRequest<{ images: ImageItem[] }>(`/images${qs ? `?${qs}` : ''}`);
  },

  setImageFavourite(imageId: string, favourite: boolean) {
    return apiRequest<{ imageId: string; favourite: boolean }>(
      `/images/${encodeURIComponent(imageId)}/favourite`,
      { method: favourite ? 'POST' : 'DELETE' },
    );
  },

  listCollections() {
    return apiRequest<{ collections: ImageCollection[] }>('/collections');
  },

  createCollection(title: string, isPublic = false) {
    return apiRequest<{ collection: ImageCollection }>('/collections', {
      method: 'POST',
      body: JSON.stringify({ title, isPublic }),
    });
  },

  addImageToCollection(collectionId: string, imageId: string) {
    return apiRequest<{ added: boolean }>(
      `/collections/${encodeURIComponent(collectionId)}/items`,
      {
        method: 'POST',
        body: JSON.stringify({ imageId }),
      },
    );
  },

  listHistory(kind?: 'movie' | 'video') {
    return apiRequest<{ history: WatchHistoryItem[] }>(
      `/history${kind ? `?kind=${kind}` : ''}`,
    );
  },
};
