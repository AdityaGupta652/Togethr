import React, { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Badge } from '@/components/common/Badge';

export interface ExternalSyncSnapshot {
  isPlaying: boolean;
  currentTimeSec: number;
  serverTimeMs: number;
  seq: number;
}

interface SyncVideoPlayerProps {
  src: string;
  poster?: string;
  title: string;
  canControl: boolean;
  isHost: boolean;
  syncSnapshot: ExternalSyncSnapshot | null;
  onPlayCommand: (currentTimeSec: number) => void;
  onPauseCommand: (currentTimeSec: number) => void;
  onSeekCommand: (currentTimeSec: number) => void;
  onHeartbeat?: (currentTimeSec: number, isPlaying: boolean) => void;
  onPermissionBlocked?: () => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const SyncVideoPlayer: React.FC<SyncVideoPlayerProps> = ({
  src,
  poster,
  title,
  canControl,
  isHost,
  syncSnapshot,
  onPlayCommand,
  onPauseCommand,
  onSeekCommand,
  onHeartbeat,
  onPermissionBlocked,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [syncLabel, setSyncLabel] = useState<'Synced' | 'Adjusting' | 'Paused'>('Paused');

  // Apply authoritative sync snapshot from Socket.IO
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !syncSnapshot) return;

    const networkDelaySec = syncSnapshot.isPlaying
      ? Math.max(0, (Date.now() - syncSnapshot.serverTimeMs) / 1000)
      : 0;
    const expectedTime = Math.max(0, syncSnapshot.currentTimeSec + networkDelaySec);
    const drift = expectedTime - video.currentTime;
    const absDrift = Math.abs(drift);

    if (absDrift > 0.9 || !syncSnapshot.isPlaying) {
      if (absDrift > 0.35) {
        video.currentTime = expectedTime;
      }
      video.playbackRate = playbackRate;
      setSyncLabel(syncSnapshot.isPlaying ? 'Synced' : 'Paused');
    } else if (absDrift > 0.35) {
      // Gentle speed nudge for minor drift without jarring jump
      video.playbackRate = drift > 0 ? 1.04 : 0.96;
      setSyncLabel('Adjusting');
    } else {
      video.playbackRate = playbackRate;
      setSyncLabel('Synced');
    }

    if (syncSnapshot.isPlaying && video.paused) {
      video.play().catch(() => {
        // Browser autoplay policy may require user gesture/mute
      });
    } else if (!syncSnapshot.isPlaying && !video.paused) {
      video.pause();
    }
    setIsPlaying(syncSnapshot.isPlaying);
  }, [syncSnapshot, playbackRate]);

  // Host periodic 5s heartbeat while playing
  useEffect(() => {
    if (!isHost || !onHeartbeat) return;
    const interval = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.paused) return;
      onHeartbeat(video.currentTime, true);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [isHost, onHeartbeat]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleTogglePlay = () => {
    if (!canControl) {
      onPermissionBlocked?.();
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      onPlayCommand(video.currentTime);
    } else {
      onPauseCommand(video.currentTime);
    }
  };

  const handleSeekBy = (deltaSec: number) => {
    if (!canControl) {
      onPermissionBlocked?.();
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    const next = Math.max(0, Math.min(duration || video.duration || 0, video.currentTime + deltaSec));
    video.currentTime = next;
    onSeekCommand(next);
  };

  const handleTimelineChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canControl) {
      onPermissionBlocked?.();
      return;
    }
    const next = Number(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = next;
    }
    setCurrentTime(next);
    onSeekCommand(next);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const next = !muted;
    video.muted = next;
    setMuted(next);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setVolume(val);
    if (videoRef.current) {
      videoRef.current.volume = val;
      videoRef.current.muted = val === 0;
      setMuted(val === 0);
    }
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative overflow-hidden rounded-[18px] border border-white/10 bg-black select-none"
    >
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        playsInline
        onClick={handleTogglePlay}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        className="w-full aspect-video bg-black cursor-pointer"
      />

      {/* Top Overlay */}
      <div className="pointer-events-none absolute top-0 inset-x-0 flex items-center justify-between gap-2 bg-gradient-to-b from-black/75 to-transparent px-4 py-3">
        <p className="text-xs sm:text-sm font-semibold text-white truncate">{title}</p>
        <div className="flex items-center gap-1.5">
          {isHost && <Badge tone="accent">Host</Badge>}
          <Badge tone={syncLabel === 'Synced' ? 'success' : 'neutral'} dot>
            {syncLabel}
          </Badge>
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="bg-gradient-to-t from-[#0B0D14]/95 via-[#0B0D14]/85 to-transparent px-3 sm:px-4 pt-4 pb-3 space-y-2">
        <input
          type="range"
          min={0}
          max={duration || 100}
          step={0.5}
          value={Math.min(currentTime, duration || 100)}
          onChange={handleTimelineChange}
          aria-label="Playback timeline"
          className="w-full h-1.5 accent-[#8B5CF6] cursor-pointer"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8B5CF6] text-white hover:brightness-110 transition"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => handleSeekBy(-10)}
              aria-label="Seek backward 10 seconds"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.08] text-white hover:bg-white/15"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleSeekBy(10)}
              aria-label="Seek forward 10 seconds"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.08] text-white hover:bg-white/15"
            >
              <RotateCw className="h-4 w-4" />
            </button>
            <span className="ml-1 text-[11px] sm:text-xs font-mono text-[#D4D4D8]">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.08] text-white"
            >
              {muted || volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={handleVolumeChange}
              aria-label="Volume"
              className="hidden sm:block w-16 accent-[#8B5CF6]"
            />

            <select
              value={playbackRate}
              onChange={(e) => {
                const rate = Number(e.target.value);
                setPlaybackRate(rate);
                if (videoRef.current) videoRef.current.playbackRate = rate;
              }}
              aria-label="Playback speed"
              className="rounded-lg border border-white/10 bg-[#131725] px-2 py-1.5 text-[11px] text-white"
            >
              <option value={0.75}>0.75x</option>
              <option value={1}>1x</option>
              <option value={1.25}>1.25x</option>
              <option value={1.5}>1.5x</option>
            </select>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.08] text-white hover:bg-white/15"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
