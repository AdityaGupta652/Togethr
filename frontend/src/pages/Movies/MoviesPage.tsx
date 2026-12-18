import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, Film, Play, RefreshCw, Search, Tv, Upload } from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { UploadMovieModal } from '@/components/movies/UploadMovieModal';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/apiClient';
import { mediaService } from '@/services/mediaService';
import type { MovieItem } from '@/types';

const GENRES = [
  'All',
  'Uploaded',
  'Animation',
  'Fantasy',
  'Sci-Fi',
  'Comedy',
  'Horror',
  'Adventure',
  'Action',
] as const;

const OFFLINE_MOVIES: MovieItem[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    title: 'Big Buck Bunny',
    slug: 'big-buck-bunny',
    description: 'Lighthearted animated open film by the Blender Institute.',
    genre: 'Animation',
    releaseYear: 2008,
    durationSec: 596,
    thumbnailUrl: 'https://peach.blender.org/wp-content/uploads/title_anouncement.jpg',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    licenseType: 'creative_commons',
    isFeatured: true,
    inWatchlist: false,
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    title: 'Sintel',
    slug: 'sintel',
    description: 'A lone wanderer embarks on a quest to reunite with a young dragon.',
    genre: 'Fantasy',
    releaseYear: 2010,
    durationSec: 888,
    thumbnailUrl: 'https://durian.blender.org/wp-content/uploads/2010/06/05.8b_comp_000272.jpg',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
    licenseType: 'creative_commons',
    isFeatured: true,
    inWatchlist: false,
  },
];

function formatMinutes(sec: number): string {
  const mins = Math.max(1, Math.round(sec / 60));
  return `${mins} min`;
}

export const MoviesPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState<string>('All');
  const [onlyWatchlist, setOnlyWatchlist] = useState(false);

  const [movies, setMovies] = useState<MovieItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [offlineFallback, setOfflineFallback] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [activePlayerMovie, setActivePlayerMovie] = useState<MovieItem | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const loadMovies = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      const res = await mediaService.listMovies({
        q: query.trim() || undefined,
        genre,
        watchlist: onlyWatchlist && Boolean(user),
      });
      setMovies(res.movies);
      setOfflineFallback(false);
    } catch {
      const filtered = OFFLINE_MOVIES.filter((m) => {
        const matchesGenre = genre === 'All' || m.genre === genre;
        const matchesQuery = `${m.title} ${m.description}`.toLowerCase().includes(query.toLowerCase());
        return matchesGenre && matchesQuery;
      });
      setMovies(filtered);
      setOfflineFallback(true);
    } finally {
      setLoading(false);
    }
  }, [query, genre, onlyWatchlist, user]);

  useEffect(() => {
    const timer = setTimeout(loadMovies, 180);
    return () => clearTimeout(timer);
  }, [loadMovies]);

  const toggleWatchlist = async (movie: MovieItem) => {
    if (!user) {
      setNotice('Sign in to save movies to your personal watchlist.');
      return;
    }
    if (offlineFallback) {
      setNotice('Start the backend and MySQL database to persist your watchlist.');
      return;
    }
    try {
      const next = !movie.inWatchlist;
      await mediaService.setWatchlist(movie.id, next);
      setMovies((prev) =>
        prev.map((m) => (m.id === movie.id ? { ...m, inWatchlist: next } : m)),
      );
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Unable to update watchlist');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Badge tone="accent" className="mb-2">
            Movies
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Cinema &amp; Open Films</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Stream authorized public-domain &amp; Creative Commons films solo or launch them straight into a Watch Room.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user && (
            <Button
              variant="secondary"
              leftIcon={<Upload className="h-4 w-4" />}
              onClick={() => setUploadOpen(true)}
            >
              Upload Movie
            </Button>
          )}
          <Button leftIcon={<Tv className="h-4 w-4" />} onClick={() => navigate('/watch')}>
            Start Watch Party
          </Button>
        </div>
      </div>

      {offlineFallback && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-4 py-3 text-xs text-[#FDE68A]">
          <span>
            Backend/MySQL unreachable—showing offline open-film preview. Start backend + MySQL for full catalog &amp; watchlist sync.
          </span>
          <Button size="sm" variant="secondary" leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={loadMovies}>
            Retry
          </Button>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-4 py-2.5 text-xs text-[#C4B5FD]">
          {notice}
        </div>
      )}

      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex flex-1 items-center gap-2.5 rounded-2xl border border-white/[0.08] bg-[#131725] px-4 py-3">
            <Search className="h-4 w-4 text-[#71717A]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search movies by title or description..."
              className="w-full bg-transparent text-sm text-white placeholder-[#71717A] focus:outline-none"
            />
          </div>
          {user && (
            <Button
              variant={onlyWatchlist ? 'primary' : 'secondary'}
              leftIcon={<Bookmark className="h-4 w-4" />}
              onClick={() => setOnlyWatchlist((w) => !w)}
            >
              My Watchlist
            </Button>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {GENRES.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGenre(g)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                genre === g
                  ? 'bg-[#8B5CF6] text-white'
                  : 'bg-[#191F30] text-[#A1A1AA] hover:text-white border border-white/[0.06]'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((idx) => (
            <Card key={idx} className="h-64 animate-pulse bg-[#191F30]/60" />
          ))}
        </div>
      ) : movies.length === 0 ? (
        <EmptyState
          icon={<Film className="h-6 w-6" />}
          title="No movies found"
          description="Try resetting your genre filter or search term."
          actionLabel="Reset filters"
          onAction={() => {
            setQuery('');
            setGenre('All');
            setOnlyWatchlist(false);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {movies.map((movie) => (
            <Card key={movie.id} padding="none" className="overflow-hidden flex flex-col justify-between">
              <div>
                <div className="relative h-44 bg-[#131725] overflow-hidden">
                  <img
                    src={movie.thumbnailUrl}
                    alt={movie.title}
                    className="h-full w-full object-cover opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D14] via-black/30 to-transparent" />
                  <div className="absolute top-3 inset-x-3 flex items-center justify-between">
                    <Badge tone="indigo">{movie.genre}</Badge>
                    <button
                      type="button"
                      onClick={() => toggleWatchlist(movie)}
                      aria-label="Toggle watchlist"
                      className={`flex h-9 w-9 items-center justify-center rounded-xl backdrop-blur-md transition ${
                        movie.inWatchlist
                          ? 'bg-[#8B5CF6] text-white'
                          : 'bg-black/45 text-white/80 hover:text-white'
                      }`}
                    >
                      <Bookmark className="h-4 w-4" fill={movie.inWatchlist ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <div className="absolute bottom-3 inset-x-4">
                    <h2 className="text-lg font-bold text-white truncate">{movie.title}</h2>
                    <p className="text-[11px] text-[#D4D4D8]">
                      {movie.releaseYear ? `${movie.releaseYear} • ` : ''}
                      {formatMinutes(movie.durationSec)} • {movie.licenseType.replace('_', ' ')}
                    </p>
                  </div>
                </div>
                <p className="p-4 pb-2 text-xs leading-relaxed text-[#A1A1AA] line-clamp-2">
                  {movie.description}
                </p>
              </div>

              <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Play className="h-3.5 w-3.5" />}
                  onClick={() => setActivePlayerMovie(movie)}
                >
                  Play Solo
                </Button>
                <Button
                  size="sm"
                  leftIcon={<Tv className="h-3.5 w-3.5" />}
                  onClick={() => navigate(`/watch?movieId=${encodeURIComponent(movie.id)}`)}
                >
                  Watch Together
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* HTML5 Movie Player Modal */}
      <Modal
        open={Boolean(activePlayerMovie)}
        onClose={() => setActivePlayerMovie(null)}
        title={activePlayerMovie?.title ?? ''}
        subtitle={activePlayerMovie?.description}
        maxWidthClass="max-w-4xl"
      >
        {activePlayerMovie && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-2xl bg-black border border-white/10">
              <video
                src={activePlayerMovie.streamUrl}
                controls
                autoPlay
                playsInline
                onEnded={() => {
                  if (user && !offlineFallback) {
                    mediaService
                      .recordMovieProgress(
                        activePlayerMovie.id,
                        activePlayerMovie.durationSec,
                        true,
                      )
                      .catch(() => {});
                  }
                }}
                className="w-full aspect-video"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setActivePlayerMovie(null)}>
                Close
              </Button>
              <Button
                leftIcon={<Tv className="h-4 w-4" />}
                onClick={() =>
                  navigate(`/watch?movieId=${encodeURIComponent(activePlayerMovie.id)}`)
                }
              >
                Open in Watch Room
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <UploadMovieModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={(movie) => {
          setMovies((prev) => [movie, ...prev.filter((m) => m.id !== movie.id)]);
          setNotice(`Uploaded "${movie.title}" — ready to stream or launch in Watch Together.`);
        }}
      />
    </div>
  );
};
