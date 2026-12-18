import React, { useEffect, useRef } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { Avatar } from '@/components/common/Avatar';
import type { LiveParticipantView } from '@/context/CallContext';

interface ParticipantTileProps {
  participant: LiveParticipantView;
  compact?: boolean;
  speakerMuted?: boolean;
}

export const ParticipantTile: React.FC<ParticipantTileProps> = ({
  participant,
  compact = false,
  speakerMuted = false,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    const track = participant.videoTrack;
    if (!el || !track) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [participant.videoTrack]);

  useEffect(() => {
    const el = audioRef.current;
    const track = participant.audioTrack;
    if (!el || !track || participant.isLocal) return;
    track.attach(el);
    el.muted = speakerMuted;
    return () => {
      track.detach(el);
    };
  }, [participant.audioTrack, participant.isLocal, speakerMuted]);

  const initials = participant.name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-[#131725] transition-all ${
        participant.isSpeaking
          ? 'border-[#8B5CF6] shadow-[0_0_24px_rgba(139,92,246,0.35)]'
          : 'border-white/10'
      } ${compact ? 'min-w-[132px] h-24' : 'aspect-video'}`}
    >
      {participant.camEnabled && participant.videoTrack ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={participant.isLocal}
          className={`h-full w-full object-cover ${participant.isLocal ? '-scale-x-100' : ''}`}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#191F30] to-[#0B0D14]">
          <Avatar initials={initials || 'U'} size={compact ? 'sm' : 'lg'} />
        </div>
      )}

      {!participant.isLocal && <audio ref={audioRef} autoPlay />}

      <div className="absolute bottom-1.5 inset-x-2 flex items-center justify-between gap-1.5">
        <span className="rounded-lg bg-black/65 px-2 py-0.5 text-[11px] font-medium text-white truncate">
          {participant.name}
          {participant.isLocal ? ' (You)' : ''}
        </span>
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
            participant.micEnabled
              ? 'bg-[#22C55E]/20 text-[#4ADE80]'
              : 'bg-[#EF4444]/25 text-[#FCA5A5]'
          }`}
        >
          {participant.micEnabled ? (
            <Mic className="h-3 w-3" />
          ) : (
            <MicOff className="h-3 w-3" />
          )}
        </span>
      </div>
    </div>
  );
};
