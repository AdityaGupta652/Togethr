import React from 'react';
import { ConnectionState } from 'livekit-client';
import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { Avatar } from '@/components/common/Avatar';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { ParticipantTile } from '@/components/calls/ParticipantTile';
import { useCall } from '@/context/CallContext';

function formatCallDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const CallOverlay: React.FC = () => {
  const {
    activeCall,
    incomingCall,
    participants,
    connectionState,
    micEnabled,
    camEnabled,
    speakerMuted,
    durationSec,
    minimized,
    permissionWarning,
    callError,
    setMinimized,
    clearError,
    acceptIncomingCall,
    declineIncomingCall,
    endActiveCall,
    toggleMic,
    toggleCamera,
    toggleSpeaker,
  } = useCall();

  const isWatchRoomCall = activeCall?.callType === 'watch_room';

  // Prefer remote participants first in the compact floating PiP dock
  const pipParticipants = [...participants].sort((a, b) => Number(a.isLocal) - Number(b.isLocal)).slice(0, 2);

  return (
    <>
      {/* Call Error Toast */}
      {callError && !activeCall && (
        <div className="fixed top-16 right-4 z-50 max-w-sm rounded-2xl border border-[#EF4444]/40 bg-[#131725] p-3.5 shadow-2xl">
          <div className="flex items-start justify-between gap-3 text-xs text-[#FCA5A5]">
            <span>{callError}</span>
            <button type="button" onClick={clearError} className="text-white/70 hover:text-white">
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Incoming Call Modal */}
      {incomingCall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
          <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#131725] p-6 text-center shadow-2xl space-y-5">
            <Badge tone="accent" dot className="mx-auto">
              Incoming {incomingCall.callType.includes('video') ? 'Video' : 'Voice'} Call
            </Badge>
            <div className="flex flex-col items-center gap-3">
              <Avatar
                initials={incomingCall.caller.displayName.slice(0, 2).toUpperCase()}
                src={incomingCall.caller.avatarUrl ?? undefined}
                size="xl"
              />
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  {incomingCall.caller.displayName}
                </h2>
                <p className="text-xs text-[#A1A1AA]">@{incomingCall.caller.username}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="danger"
                leftIcon={<PhoneOff className="h-4 w-4" />}
                onClick={declineIncomingCall}
              >
                Decline
              </Button>
              <Button leftIcon={<Phone className="h-4 w-4" />} onClick={acceptIncomingCall}>
                Accept
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Live Video PiP Dock (Non-blocking so user can freely scroll & browse the website) */}
      {activeCall && minimized && !isWatchRoomCall && (
        <div className="fixed bottom-20 md:bottom-6 right-3 sm:right-5 z-40 w-[260px] sm:w-[300px] rounded-2xl border border-[#8B5CF6]/45 bg-[#131725]/95 p-2.5 shadow-2xl backdrop-blur-xl space-y-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#22C55E] animate-pulse" />
              <span className="text-[11px] font-bold text-white font-mono">
                {connectionState === ConnectionState.Reconnecting
                  ? 'Reconnecting...'
                  : formatCallDuration(durationSec)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMinimized(false)}
              aria-label="Expand call"
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-semibold text-white hover:bg-white/20"
            >
              <Maximize2 className="h-3 w-3" />
              <span>Expand</span>
            </button>
          </div>

          {pipParticipants.length > 0 && (
            <div className={`grid gap-1.5 ${pipParticipants.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {pipParticipants.map((p) => (
                <ParticipantTile
                  key={p.sid}
                  participant={p}
                  compact
                  speakerMuted={speakerMuted}
                />
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={toggleMic}
              aria-label={micEnabled ? 'Mute mic' : 'Unmute mic'}
              className={`flex h-9 flex-1 items-center justify-center rounded-xl ${
                micEnabled ? 'bg-white/10 text-white' : 'bg-[#EF4444]/20 text-[#FCA5A5]'
              }`}
            >
              {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={toggleCamera}
              aria-label={camEnabled ? 'Camera off' : 'Camera on'}
              className={`flex h-9 flex-1 items-center justify-center rounded-xl ${
                camEnabled ? 'bg-[#8B5CF6]/25 text-[#C4B5FD]' : 'bg-white/10 text-[#A1A1AA]'
              }`}
            >
              {camEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={toggleSpeaker}
              aria-label={speakerMuted ? 'Unmute speakers' : 'Mute speakers'}
              className={`flex h-9 flex-1 items-center justify-center rounded-xl ${
                speakerMuted ? 'bg-[#F59E0B]/20 text-[#FDE68A]' : 'bg-white/10 text-white'
              }`}
            >
              {speakerMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={endActiveCall}
              aria-label="End call"
              className="flex h-9 px-3 items-center justify-center rounded-xl bg-[#EF4444] text-white"
            >
              <PhoneOff className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Fullscreen / Modal Call Screen (for standalone 1:1 & Group calls) */}
      {activeCall && !minimized && !isWatchRoomCall && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#0B0D14]/98 p-4 sm:p-6">
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 pb-4">
            <div className="flex items-center gap-2.5">
              <Badge
                tone={connectionState === ConnectionState.Connected ? 'success' : 'accent'}
                dot
              >
                {connectionState === ConnectionState.Connected
                  ? `Connected • ${formatCallDuration(durationSec)}`
                  : connectionState === ConnectionState.Reconnecting
                    ? 'Reconnecting...'
                    : activeCall.status === 'ringing'
                      ? 'Calling...'
                      : 'Connecting...'}
              </Badge>
              <span className="text-xs text-[#A1A1AA] hidden sm:inline">
                LiveKit SFU • {participants.length} participant(s)
              </span>
            </div>

            <button
              type="button"
              onClick={() => setMinimized(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 px-3 py-2 text-xs font-semibold text-[#C4B5FD] hover:bg-[#8B5CF6]/30"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span>Scroll &amp; Browse Website</span>
            </button>
          </div>

          {permissionWarning && (
            <div className="mx-auto mb-3 w-full max-w-5xl rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-4 py-2 text-xs text-[#FDE68A]">
              {permissionWarning}
            </div>
          )}

          {connectionState === ConnectionState.Reconnecting && (
            <div className="mx-auto mb-3 flex w-full max-w-5xl items-center gap-2 rounded-xl border border-[#6366F1]/40 bg-[#6366F1]/15 px-4 py-2 text-xs text-[#A5B4FC]">
              <Wifi className="h-4 w-4 animate-pulse" />
              <span>Network interruption detected—attempting automatic LiveKit reconnection...</span>
            </div>
          )}

          <div className="mx-auto flex-1 w-full max-w-5xl overflow-y-auto flex items-center justify-center">
            <div
              className={`grid w-full gap-4 ${
                participants.length <= 1
                  ? 'grid-cols-1 max-w-2xl'
                  : participants.length === 2
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {participants.map((p) => (
                <ParticipantTile key={p.sid} participant={p} speakerMuted={speakerMuted} />
              ))}
            </div>
          </div>

          {/* Bottom Call Controls */}
          <div className="mx-auto pt-4 flex items-center justify-center gap-3 pb-safe">
            <button
              type="button"
              onClick={toggleMic}
              aria-label={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
              className={`flex h-12 w-12 items-center justify-center rounded-2xl transition ${
                micEnabled
                  ? 'bg-[#191F30] text-white border border-white/10'
                  : 'bg-[#EF4444]/20 text-[#FCA5A5] border border-[#EF4444]/40'
              }`}
            >
              {micEnabled ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
            </button>

            <button
              type="button"
              onClick={toggleCamera}
              aria-label={camEnabled ? 'Turn camera off' : 'Turn camera on'}
              className={`flex h-12 w-12 items-center justify-center rounded-2xl transition ${
                camEnabled
                  ? 'bg-[#191F30] text-white border border-white/10'
                  : 'bg-white/[0.06] text-[#A1A1AA] border border-white/10'
              }`}
            >
              {camEnabled ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
            </button>

            <button
              type="button"
              onClick={toggleSpeaker}
              aria-label={speakerMuted ? 'Unmute speakers' : 'Mute speakers'}
              className={`flex h-12 w-12 items-center justify-center rounded-2xl transition ${
                speakerMuted
                  ? 'bg-[#F59E0B]/20 text-[#FDE68A] border border-[#F59E0B]/40'
                  : 'bg-[#191F30] text-white border border-white/10'
              }`}
            >
              {speakerMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>

            <button
              type="button"
              onClick={endActiveCall}
              aria-label="End call"
              className="flex h-12 px-6 items-center justify-center gap-2 rounded-2xl bg-[#EF4444] text-sm font-semibold text-white hover:brightness-110 transition"
            >
              <PhoneOff className="h-5 w-5" />
              <span>End Call</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
