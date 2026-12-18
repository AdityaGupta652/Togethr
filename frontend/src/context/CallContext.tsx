import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ConnectionState,
  Room,
  RoomEvent,
  Track,
  type LocalParticipant,
  type Participant,
  type RemoteParticipant,
} from 'livekit-client';
import { useAuth } from '@/context/AuthContext';
import { callService } from '@/services/callService';
import { connectSocket } from '@/sockets/socketClient';
import type { CallRecord, CallType, IncomingCallPayload, LiveKitGrant } from '@/types';

export interface LiveParticipantView {
  sid: string;
  identity: string;
  name: string;
  isLocal: boolean;
  isSpeaking: boolean;
  micEnabled: boolean;
  camEnabled: boolean;
  videoTrack: Track | null;
  audioTrack: Track | null;
}

interface CallContextValue {
  activeCall: CallRecord | null;
  incomingCall: IncomingCallPayload | null;
  participants: LiveParticipantView[];
  connectionState: ConnectionState;
  micEnabled: boolean;
  camEnabled: boolean;
  speakerMuted: boolean;
  durationSec: number;
  minimized: boolean;
  permissionWarning: string | null;
  callError: string | null;
  setMinimized: (value: boolean) => void;
  clearError: () => void;
  startCall: (callType: Exclude<CallType, 'watch_room'>, participantIds: string[]) => Promise<void>;
  acceptIncomingCall: () => Promise<void>;
  declineIncomingCall: () => Promise<void>;
  joinWatchRoomCall: (roomCode: string, enableVideo?: boolean) => Promise<void>;
  leaveWatchRoomCall: () => Promise<void>;
  endActiveCall: () => Promise<void>;
  toggleMic: () => Promise<void>;
  toggleCamera: () => Promise<void>;
  toggleSpeaker: () => void;
}

const CallContext = createContext<CallContextValue | null>(null);

function extractParticipantViews(
  room: Room,
  activeSpeakerSids: Set<string>,
): LiveParticipantView[] {
  const toView = (p: LocalParticipant | RemoteParticipant, isLocal: boolean): LiveParticipantView => {
    const camPub = p.getTrackPublication(Track.Source.Camera);
    const micPub = p.getTrackPublication(Track.Source.Microphone);
    return {
      sid: p.sid,
      identity: p.identity,
      name: p.name || p.identity,
      isLocal,
      isSpeaking: activeSpeakerSids.has(p.sid),
      micEnabled: Boolean(micPub && !micPub.isMuted),
      camEnabled: Boolean(camPub && !camPub.isMuted && camPub.track),
      videoTrack: camPub?.track ?? null,
      audioTrack: !isLocal ? (micPub?.track ?? null) : null,
    };
  };

  const list: LiveParticipantView[] = [toView(room.localParticipant, true)];
  room.remoteParticipants.forEach((remote) => {
    list.push(toView(remote, false));
  });
  return list;
}

export const CallProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, accessToken } = useAuth();

  const roomRef = useRef<Room | null>(null);
  const activeCallRef = useRef<CallRecord | null>(null);
  const speakerSidsRef = useRef<Set<string>>(new Set());

  const [activeCall, setActiveCall] = useState<CallRecord | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCallPayload | null>(null);
  const [participants, setParticipants] = useState<LiveParticipantView[]>([]);
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    ConnectionState.Disconnected,
  );
  const [micEnabled, setMicEnabled] = useState(false);
  const [camEnabled, setCamEnabled] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [minimized, setMinimized] = useState(false);
  const [permissionWarning, setPermissionWarning] = useState<string | null>(null);
  const [callError, setCallError] = useState<string | null>(null);

  activeCallRef.current = activeCall;

  const syncParticipantsFromRoom = useCallback(() => {
    if (!roomRef.current) {
      setParticipants([]);
      return;
    }
    setParticipants(extractParticipantViews(roomRef.current, speakerSidsRef.current));
  }, []);

  const teardownRoom = useCallback(async () => {
    if (roomRef.current) {
      await roomRef.current.disconnect().catch(() => {});
      roomRef.current = null;
    }
    speakerSidsRef.current = new Set();
    setParticipants([]);
    setConnectionState(ConnectionState.Disconnected);
    setActiveCall(null);
    setMicEnabled(false);
    setCamEnabled(false);
    setDurationSec(0);
    setMinimized(false);
  }, []);

  const connectToLiveKit = useCallback(
    async (call: CallRecord, grant: LiveKitGrant, wantAudio: boolean, wantVideo: boolean) => {
      await teardownRoom();
      setPermissionWarning(null);
      setCallError(null);

      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
      });
      roomRef.current = room;
      setActiveCall(call);

      const refresh = () => syncParticipantsFromRoom();

      room
        .on(RoomEvent.ConnectionStateChanged, (state) => {
          setConnectionState(state);
          refresh();
        })
        .on(RoomEvent.ParticipantConnected, refresh)
        .on(RoomEvent.ParticipantDisconnected, refresh)
        .on(RoomEvent.TrackSubscribed, refresh)
        .on(RoomEvent.TrackUnsubscribed, refresh)
        .on(RoomEvent.LocalTrackPublished, refresh)
        .on(RoomEvent.LocalTrackUnpublished, refresh)
        .on(RoomEvent.TrackMuted, refresh)
        .on(RoomEvent.TrackUnmuted, refresh)
        .on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
          speakerSidsRef.current = new Set(speakers.map((s) => s.sid));
          refresh();
        })
        .on(RoomEvent.Disconnected, () => {
          setConnectionState(ConnectionState.Disconnected);
        });

      try {
        await room.connect(grant.livekitUrl, grant.token);
      } catch (err) {
        await teardownRoom();
        throw err instanceof Error
          ? new Error(`Could not connect to LiveKit (${err.message}). Check LIVEKIT_URL in backend/.env.`)
          : new Error('Could not connect to LiveKit server.');
      }
      setConnectionState(room.state);

      // Request camera/mic permissions only now when actively joining the call
      let audioOk = false;
      let videoOk = false;

      if (wantAudio) {
        try {
          await room.localParticipant.setMicrophoneEnabled(true);
          audioOk = true;
        } catch (err) {
          setPermissionWarning(
            err instanceof Error
              ? `Microphone permission unavailable (${err.message}). Connected in listen-only mode.`
              : 'Microphone access denied. Connected in listen-only mode.',
          );
        }
      }

      if (wantVideo) {
        try {
          await room.localParticipant.setCameraEnabled(true);
          videoOk = true;
        } catch (err) {
          setPermissionWarning((prev) =>
            prev
              ? `${prev} Camera unavailable.`
              : err instanceof Error
                ? `Camera unavailable (${err.message}). Continuing with audio only.`
                : 'Camera permission denied. Continuing with audio only.',
          );
        }
      }

      setMicEnabled(audioOk);
      setCamEnabled(videoOk);
      refresh();
    },
    [syncParticipantsFromRoom, teardownRoom],
  );

  // Duration timer while connected
  useEffect(() => {
    if (!activeCall || connectionState !== ConnectionState.Connected) return;
    const timer = window.setInterval(() => {
      setDurationSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeCall, connectionState]);

  // Socket.IO Call Signaling Listeners
  useEffect(() => {
    if (!user || !accessToken) return;
    const socket = connectSocket(accessToken);

    const onIncoming = (payload: IncomingCallPayload) => {
      if (activeCallRef.current) return;
      setIncomingCall(payload);
    };

    const onAccepted = (payload: { callId: string }) => {
      setActiveCall((prev) =>
        prev && prev.id === payload.callId ? { ...prev, status: 'active' } : prev,
      );
    };

    const onRejected = (payload: { callId: string }) => {
      if (activeCallRef.current?.id === payload.callId) {
        const isDirect =
          activeCallRef.current.callType === 'direct_audio' ||
          activeCallRef.current.callType === 'direct_video';
        if (isDirect) {
          setCallError('Call was declined.');
          teardownRoom();
        }
      }
    };

    const onEnded = (payload: { callId: string }) => {
      if (incomingCall?.callId === payload.callId) {
        setIncomingCall(null);
      }
      if (activeCallRef.current?.id === payload.callId) {
        teardownRoom();
      }
    };

    socket.on('call:incoming', onIncoming);
    socket.on('call:accepted', onAccepted);
    socket.on('call:rejected', onRejected);
    socket.on('call:ended', onEnded);

    return () => {
      socket.off('call:incoming', onIncoming);
      socket.off('call:accepted', onAccepted);
      socket.off('call:rejected', onRejected);
      socket.off('call:ended', onEnded);
    };
  }, [user, accessToken, incomingCall?.callId, teardownRoom]);

  const startCall = useCallback(
    async (callType: Exclude<CallType, 'watch_room'>, participantIds: string[]) => {
      setCallError(null);
      try {
        const res = await callService.initiateCall(callType, participantIds);
        const wantVideo = callType === 'direct_video' || callType === 'group_video';
        await connectToLiveKit(res.call, res.livekit, true, wantVideo);
      } catch (err) {
        setCallError(err instanceof Error ? err.message : 'Unable to start call');
      }
    },
    [connectToLiveKit],
  );

  const acceptIncomingCall = useCallback(async () => {
    if (!incomingCall) return;
    const pending = incomingCall;
    setIncomingCall(null);
    setCallError(null);
    try {
      const res = await callService.respondToCall(pending.callId, 'accept');
      if (res.call && res.livekit) {
        const wantVideo =
          pending.callType === 'direct_video' || pending.callType === 'group_video';
        await connectToLiveKit(res.call, res.livekit, true, wantVideo);
      }
    } catch (err) {
      setCallError(err instanceof Error ? err.message : 'Unable to join call');
    }
  }, [incomingCall, connectToLiveKit]);

  const declineIncomingCall = useCallback(async () => {
    if (!incomingCall) return;
    const pending = incomingCall;
    setIncomingCall(null);
    await callService.respondToCall(pending.callId, 'decline').catch(() => {});
  }, [incomingCall]);

  const joinWatchRoomCall = useCallback(
    async (roomCode: string, enableVideo = true) => {
      setCallError(null);
      try {
        const res = await callService.getWatchRoomCallToken(roomCode);
        await connectToLiveKit(res.call, res.livekit, true, enableVideo);
        setMinimized(true);
      } catch (err) {
        setCallError(err instanceof Error ? err.message : 'Unable to join watch room call');
      }
    },
    [connectToLiveKit],
  );

  const endActiveCall = useCallback(async () => {
    const current = activeCallRef.current;
    await teardownRoom();
    if (current && current.callType !== 'watch_room') {
      await callService.endCall(current.id).catch(() => {});
    }
  }, [teardownRoom]);

  const leaveWatchRoomCall = useCallback(async () => {
    await teardownRoom();
  }, [teardownRoom]);

  const toggleSpeaker = useCallback(() => {
    setSpeakerMuted((prev) => !prev);
  }, []);

  const toggleMediaTrack = useCallback(
    async (kind: 'microphone' | 'camera') => {
      const room = roomRef.current;
      if (!room || room.state !== ConnectionState.Connected) {
        setPermissionWarning('Call is not connected to LiveKit yet.');
        return;
      }
      if (!window.isSecureContext) {
        setPermissionWarning(`Open TOGETHR over HTTPS (or localhost) to use your ${kind}.`);
        return;
      }

      const isMic = kind === 'microphone';
      const next = isMic ? !micEnabled : !camEnabled;
      try {
        if (isMic) {
          await room.localParticipant.setMicrophoneEnabled(next);
          setMicEnabled(next);
        } else {
          await room.localParticipant.setCameraEnabled(next);
          setCamEnabled(next);
        }
        setPermissionWarning(null);
        syncParticipantsFromRoom();
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setPermissionWarning(`No ${kind} device was detected on this device.`);
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setPermissionWarning(`Your ${kind} is currently in use by another app or tab.`);
        } else {
          setPermissionWarning(`Unable to access ${kind}. Check browser and OS permissions.`);
        }
      }
    },
    [micEnabled, camEnabled, syncParticipantsFromRoom],
  );

  const toggleMic = useCallback(() => toggleMediaTrack('microphone'), [toggleMediaTrack]);

  const toggleCamera = useCallback(() => toggleMediaTrack('camera'), [toggleMediaTrack]);

  return (
    <CallContext.Provider
      value={{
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
        clearError: () => setCallError(null),
        startCall,
        acceptIncomingCall,
        declineIncomingCall,
        joinWatchRoomCall,
        leaveWatchRoomCall,
        endActiveCall,
        toggleMic,
        toggleCamera,
        toggleSpeaker,
      }}
    >
      {children}
    </CallContext.Provider>
  );
};

export function useCall(): CallContextValue {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error('useCall must be used inside CallProvider');
  return ctx;
}
