import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, ListVideo, Play, Plus, RefreshCw, Search, Tv } from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/apiClient';
import { mediaService } from '@/services/mediaService';
import type { VideoItem, VideoPlaylist } from '@/types';

const VIDEO_CATEGORIES = ['All', 'Short Film', 'Travel & Nature', 'Action & Motion', 'Entertainment'] as const;

const OFFLINE_VIDEOS: VideoItem[] = [
  {
    id: '22222222-2222-4222-8222-222222222201',
    title: 'Elephants Dream',
    slug: 'elephants-dream',
    description: 'First open movie produced with Blender: Proog and Emo explore a surreal mechanical world.',
    category: 'Short Film',
    creatorName: 'Orange Open Movie Project',
    durationSec: 653,
    thumbnailUrl: 'https://orange.blender.org/wp-content/themes/orange/images/media/gallery/s1_proog_1024.jpg',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    licenseType: 'creative_commons',
    isTrending: true,
    isFavourite: false,
  },
  {
    id: '22222222-2222-4222-8222-222222222202',
    title: 'For Bigger Escapes',
    slug: 'for-bigger-escapes',
    description: 'Outdoor adventure showcase reel for testing synchronized video playback.',
    category: 'Travel & Nature',
    creatorName: 'Open Showcase',
    durationSec: 15,
    thumbnailUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/ForBiggerEscapes.jpg',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    licenseType: 'public_domain',
    isTrending: true,
    isFavourite: false,
  },
];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const VideosPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [onlyTrending, setOnlyTrending] = useState(false);

  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [playlists, setPlaylists] = useState<VideoPlaylist[]>([]);
  const [loading, setLoading] = useState(true);
  const [offlineFallback, setOfflineFallback] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [playlistTargetVideo, setPlaylistTargetVideo] = useState<VideoItem | null>(null);
  const [playlistsModalOpen, setPlaylistsModalOpen] = useState(false);
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('');

  const loadVideos = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      const res = await mediaService.listVideos({
        q: query.trim() || undefined,
        category,
        trending: onlyTrending,
      });
      setVideos(res.videos);
      setOfflineFallback(false);

      if (user) {
        const pl = await mediaService.listPlaylists();
        setPlaylists(pl.playlists);
      }
    } catch {
      const filtered = OFFLINE_VIDEOS.filter((v) => {
        const matchesCat = category === 'All' || v.category === category;
        const matchesQuery = `${v.title} ${v.description} ${v.creatorName}`
          .toLowerCase()
          .includes(query.toLowerCase());
        const matchesTrend = !onlyTrending || v.isTrending;
        return matchesCat && matchesQuery && matchesTrend;
      });
      setVideos(filtered);
      setOfflineFallback(true);
    } finally {
      setLoading(false);
    }
  }, [query, category, onlyTrending, user]);

  useEffect(() => {
    const timer = setTimeout(loadVideos, 180);
    return () => clearTimeout(timer);
  }, [loadVideos]);

  const toggleFavourite = async (video: VideoItem) => {
    if (!user) {
      setNotice('Sign in to save favourite videos.');
      return;
    }
    if (offlineFallback) {
      setNotice('Start backend + MySQL to persist favourites.');
      return;
    }
    try {
      const next = !video.isFavourite;
      await mediaService.setVideoFavourite(video.id, next);
      setVideos((prev) =>
        prev.map((v) => (v.id === video.id ? { ...v, isFavourite: next } : v)),
      );
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Unable to save video');
    }
  };

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newPlaylistTitle.trim()) return;
    try {
      const res = await mediaService.createPlaylist(newPlaylistTitle.trim());
      setPlaylists((prev) => [res.playlist, ...prev]);
      setNewPlaylistTitle('');
      if (playlistTargetVideo) {
        await mediaService.addVideoToPlaylist(res.playlist.id, playlistTargetVideo.id);
        setPlaylists((prev) =>
          prev.map((p) => (p.id === res.playlist.id ? { ...p, itemCount: p.itemCount + 1 } : p)),
        );
        setPlaylistTargetVideo(null);
        setPlaylistsModalOpen(false);
        setNotice(`Added "${playlistTargetVideo.title}" to "${res.playlist.title}".`);
      }
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Unable to create playlist');
    }
  };

  const handleAddToExistingPlaylist = async (playlist: VideoPlaylist) => {
    if (!playlistTargetVideo) return;
    try {
      await mediaService.addVideoToPlaylist(playlist.id, playlistTargetVideo.id);
      setPlaylists((prev) =>
        prev.map((p) => (p.id === playlist.id ? { ...p, itemCount: p.itemCount + 1 } : p)),
      );
      setNotice(`Added "${playlistTargetVideo.title}" to "${playlist.title}".`);
      setPlaylistTargetVideo(null);
      setPlaylistsModalOpen(false);
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Unable to add video to playlist');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Badge tone="indigo" className="mb-2">
            Dedicated Video Hub
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Videos &amp; Playlists</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Independent discovery for creator clips, short films, and playlists—shareable straight to Watch Rooms.
          </p>
        </div>
        <Button
          variant="secondary"
          leftIcon={<ListVideo className="h-4 w-4" />}
          onClick={() => {
            if (!user) {
              setNotice('Sign in to create and manage personal video playlists.');
              return;
            }
            setPlaylistTargetVideo(null);
            setPlaylistsModalOpen(true);
          }}
        >
          My Playlists ({playlists.length})
        </Button>
      </div>

      {offlineFallback && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-4 py-3 text-xs text-[#FDE68A]">
          <span>
            Backend/MySQL unreachable—showing offline preview videos. Start backend + MySQL for playlists &amp; history.
          </span>
          <Button size="sm" variant="secondary" leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={loadVideos}>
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
              placeholder="Search videos or creators..."
              className="w-full bg-transparent text-sm text-white placeholder-[#71717A] focus:outline-none"
            />
          </div>
          <Button
            variant={onlyTrending ? 'primary' : 'secondary'}
            onClick={() => setOnlyTrending((t) => !t)}
          >
            Trending Only
          </Button>
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {VIDEO_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                category === cat
                  ? 'bg-[#8B5CF6] text-white'
                  : 'bg-[#191F30] text-[#A1A1AA] hover:text-white border border-white/[0.06]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((idx) => (
            <Card key={idx} className="h-64 animate-pulse bg-[#191F30]/60" />
          ))}
        </div>
      ) : videos.length === 0 ? (
        <EmptyState
          icon={<Play className="h-6 w-6" />}
          title="No videos match your filters"
          description="Try clearing the search query or switching categories."
          actionLabel="Reset filters"
          onAction={() => {
            setQuery('');
            setCategory('All');
            setOnlyTrending(false);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {videos.map((video) => (
            <Card key={video.id} padding="none" className="overflow-hidden flex flex-col justify-between">
              <div>
                <div
                  onClick={() => setActiveVideo(video)}
                  className="relative aspect-video cursor-pointer bg-[#131725] overflow-hidden group"
                >
                  <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    className="h-full w-full object-cover opacity-85 group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D14] via-black/25 to-transparent" />
                  <div className="absolute top-3 inset-x-3 flex items-center justify-between">
                    <Badge tone="neutral">{video.category}</Badge>
                    <span className="rounded-lg bg-black/60 px-2 py-1 text-[11px] font-mono text-white">
                      {formatDuration(video.durationSec)}
                    </span>
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#8B5CF6]/90 text-white shadow-glow group-hover:scale-110 transition">
                      <Play className="h-5 w-5 ml-0.5" />
                    </span>
                  </div>
                </div>

                <div className="p-4 pb-2">
                  <h2 className="text-base font-bold text-white">{video.title}</h2>
                  <p className="text-xs text-[#A78BFA] mt-0.5">{video.creatorName}</p>
                  <p className="text-xs text-[#A1A1AA] mt-1.5 line-clamp-2">{video.description}</p>
                </div>
              </div>

              <div className="px-4 pb-4 pt-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleFavourite(video)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
                      video.isFavourite
                        ? 'bg-[#EF4444]/15 text-[#FCA5A5]'
                        : 'bg-white/[0.05] text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    <Heart className="h-3.5 w-3.5" fill={video.isFavourite ? 'currentColor' : 'none'} />
                    <span>{video.isFavourite ? 'Saved' : 'Save'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) {
                        setNotice('Sign in to add videos to playlists.');
                        return;
                      }
                      setPlaylistTargetVideo(video);
                      setPlaylistsModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.05] px-3 py-2 text-xs font-medium text-[#A1A1AA] hover:text-white transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Playlist</span>
                  </button>
                </div>
                <Button
                  size="sm"
                  leftIcon={<Tv className="h-3.5 w-3.5" />}
                  onClick={() => navigate(`/watch?videoId=${encodeURIComponent(video.id)}`)}
                >
                  Watch Together
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Video Playback Modal */}
      <Modal
        open={Boolean(activeVideo)}
        onClose={() => setActiveVideo(null)}
        title={activeVideo?.title ?? ''}
        subtitle={activeVideo ? `${activeVideo.creatorName} • ${activeVideo.category}` : undefined}
        maxWidthClass="max-w-4xl"
      >
        {activeVideo && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-2xl bg-black border border-white/10">
              <video
                src={activeVideo.streamUrl}
                controls
                autoPlay
                playsInline
                onEnded={() => {
                  if (user && !offlineFallback) {
                    mediaService
                      .recordVideoProgress(activeVideo.id, activeVideo.durationSec, true)
                      .catch(() => {});
                  }
                }}
                className="w-full aspect-video"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setActiveVideo(null)}>
                Close
              </Button>
              <Button
                leftIcon={<Tv className="h-4 w-4" />}
                onClick={() => navigate(`/watch?videoId=${encodeURIComponent(activeVideo.id)}`)}
              >
                Watch Together
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Personal Playlists Modal */}
      <Modal
        open={playlistsModalOpen}
        onClose={() => {
          setPlaylistsModalOpen(false);
          setPlaylistTargetVideo(null);
        }}
        title={playlistTargetVideo ? `Add "${playlistTargetVideo.title}" to Playlist` : 'Your Video Playlists'}
        subtitle="Organize clips for solo playback or group watch parties"
      >
        <div className="space-y-4">
          <form onSubmit={handleCreatePlaylist} className="flex gap-2">
            <input
              type="text"
              value={newPlaylistTitle}
              onChange={(e) => setNewPlaylistTitle(e.target.value)}
              placeholder="New playlist name..."
              className="flex-1 rounded-xl border border-white/10 bg-[#191F30] px-3 py-2 text-sm text-white placeholder-[#71717A] focus:border-[#8B5CF6] focus:outline-none"
            />
            <Button type="submit" size="sm">
              Create
            </Button>
          </form>

          {playlists.length === 0 ? (
            <p className="text-xs text-[#A1A1AA]">No playlists yet. Create one above!</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {playlists.map((pl) => (
                <div
                  key={pl.id}
                  className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#191F30] px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">{pl.title}</p>
                    <p className="text-[11px] text-[#A1A1AA]">{pl.itemCount} videos</p>
                  </div>
                  {playlistTargetVideo && (
                    <Button size="sm" variant="secondary" onClick={() => handleAddToExistingPlaylist(pl)}>
                      Add
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
