import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ConnectionState } from 'livekit-client';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Film,
  Link2,
  LogIn,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  PictureInPicture2,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Tv,
  Upload,
  UserPlus,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ParticipantTile } from '@/components/calls/ParticipantTile';
import { Avatar } from '@/components/common/Avatar';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Modal } from '@/components/common/Modal';
import { UploadMovieModal } from '@/components/movies/UploadMovieModal';
import { InlineWebsiteFrame } from '@/components/player/InlineWebsiteFrame';
import { SharedWebsiteStage } from '@/components/player/SharedWebsiteStage';
import {
  SyncVideoPlayer,
  type ExternalSyncSnapshot,
} from '@/components/player/SyncVideoPlayer';
import { useAuth } from '@/context/AuthContext';
import { useCall } from '@/context/CallContext';
import { ApiError } from '@/services/apiClient';
import { mediaService } from '@/services/mediaService';
import { roomService } from '@/services/roomService';
import { socialService } from '@/services/socialService';
import { connectSocket } from '@/sockets/socketClient';
import { useUrlHistory } from '@/utils/urlHistory';
import type {
  FriendItem,
  MovieItem,
  RoomMessageItem,
  RoomSyncState,
  VideoItem,
  WatchRoomDetail,
} from '@/types';

const ROOM_EMOJIS = ['👍', '❤️', '😂', '🔥', '🍿'];

export const WatchPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, accessToken, initializing } = useAuth();
  const {
    activeCall,
    participants: callParticipants,
    connectionState: callConnectionState,
    micEnabled,
    camEnabled,
    speakerMuted,
    permissionWarning,
    callError,
    joinWatchRoomCall,
    leaveWatchRoomCall,
    toggleMic,
    toggleCamera,
    toggleSpeaker,
    clearError: clearCallError,
  } = useCall();

  const codeParam = searchParams.get('code')?.trim().toUpperCase() || '';
  const movieParam = searchParams.get('movieId') || '';
  const videoParam = searchParams.get('videoId') || '';
  const websiteParam = searchParams.get('websiteUrl') || '';

  const [recentRooms, setRecentRooms] = useState<WatchRoomDetail[]>([]);
  const [movies, setMovies] = useState<MovieItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [friends, setFriends] = useState<FriendItem[]>([]);

  const [activeRoom, setActiveRoom] = useState<WatchRoomDetail | null>(null);
  const [syncSnapshot, setSyncSnapshot] = useState<ExternalSyncSnapshot | null>(null);
  const syncSeqRef = useRef(0);

  const [roomMessages, setRoomMessages] = useState<RoomMessageItem[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [shareLinkInput, setShareLinkInput] = useState('');
  const [activeTab, setActiveTab] = useState<'chat' | 'people' | 'shared'>('chat');
  const [mobilePanelOpen, setMobilePanelOpen] = useState(true);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [floatingCallPip, setFloatingCallPip] = useState(false);

  const [joinCodeInput, setJoinCodeInput] = useState(codeParam);
  const [createOpen, setCreateOpen] = useState(
    Boolean(movieParam || videoParam || websiteParam),
  );
  const [uploadMovieOpen, setUploadMovieOpen] = useState(false);
  const [previewWebsiteUrl, setPreviewWebsiteUrl] = useState<string | null>(null);
  const [switchSourceOpen, setSwitchSourceOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);

  const [newRoomName, setNewRoomName] = useState('');
  const [selectedSourceType, setSelectedSourceType] = useState<'movie' | 'video' | 'website'>(
    websiteParam ? 'website' : videoParam ? 'video' : 'movie',
  );
  const [selectedMovieId, setSelectedMovieId] = useState(movieParam);
  const [selectedVideoId, setSelectedVideoId] = useState(videoParam);
  const [selectedWebsiteUrl, setSelectedWebsiteUrl] = useState(websiteParam);
  const { history: urlHistory, rememberUrl } = useUrlHistory();
  const [isPrivate, setIsPrivate] = useState(true);
  const [hostOnlyControls, setHostOnlyControls] = useState(true);

  const [selectedInviteIds, setSelectedInviteIds] = useState<string[]>([]);
  const [copiedCode, setCopiedCode] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  const isHost = Boolean(user && activeRoom && activeRoom.hostUserId === user.id);
  const canControl = Boolean(
    user &&
      activeRoom &&
      (activeRoom.hostUserId === user.id ||
        !activeRoom.hostOnlyControls ||
        activeRoom.participants.some((p) => p.userId === user.id && p.role === 'cohost')),
  );

  const inThisRoomCall = Boolean(
    activeRoom &&
      activeCall?.callType === 'watch_room' &&
      activeCall.watchRoomId === activeRoom.id &&
      callConnectionState !== ConnectionState.Disconnected,
  );

  // Load catalogs & recent rooms
  useEffect(() => {
    if (!user) return;
    Promise.all([
      roomService.listRecent().catch(() => ({ rooms: [] })),
      mediaService.listMovies().catch(() => ({ movies: [] })),
      mediaService.listVideos().catch(() => ({ videos: [] })),
      socialService.listFriends().catch(() => ({ friends: [] })),
    ]).then(([rRes, mRes, vRes, fRes]) => {
      setRecentRooms(rRes.rooms);
      setMovies(mRes.movies);
      setVideos(vRes.videos);
      setFriends(fRes.friends);
      if (!selectedMovieId && mRes.movies[0]) setSelectedMovieId(mRes.movies[0].id);
      if (!selectedVideoId && vRes.videos[0]) setSelectedVideoId(vRes.videos[0].id);
    });
  }, [user, selectedMovieId, selectedVideoId]);

  const joinRoomByCode = useCallback(
    async (code: string) => {
      const normalized = code.trim().toUpperCase();
      if (!normalized) return;
      setErrorMsg(null);
      setStatusMsg(null);
      try {
        const [roomRes, msgRes] = await Promise.all([
          roomService.joinRoom(normalized),
          roomService.listMessages(normalized).catch(() => ({ messages: [] })),
        ]);
        setActiveRoom(roomRes.room);
        setRoomMessages(msgRes.messages);
        setUnreadChatCount(0);
        setSearchParams({ code: roomRes.room.roomCode });
        syncSeqRef.current += 1;
        setSyncSnapshot({
          isPlaying: roomRes.room.isPlaying,
          currentTimeSec: roomRes.room.currentTimeSec,
          serverTimeMs: new Date(roomRes.room.stateUpdatedAt).getTime(),
          seq: syncSeqRef.current,
        });
      } catch (err) {
        setErrorMsg(err instanceof ApiError ? err.message : 'Unable to join watch room');
      }
    },
    [setSearchParams],
  );

  useEffect(() => {
    if (!user || !codeParam || activeRoom?.roomCode === codeParam) return;
    joinRoomByCode(codeParam);
  }, [user, codeParam, activeRoom?.roomCode, joinRoomByCode]);

  // Socket.IO Watch Room Sync + Chat + Reactions
  useEffect(() => {
    if (!user || !accessToken || !activeRoom) return;
    const socket = connectSocket(accessToken);

    const joinSyncChannel = () => {
      socket.emit('room:join', { roomCode: activeRoom.roomCode });
    };

    joinSyncChannel();
    socket.on('connect', joinSyncChannel);

    const onRoomState = (state: RoomSyncState) => {
      if (state.roomId !== activeRoom.id) return;
      setActiveRoom((prev) =>
        prev
          ? {
              ...prev,
              hostOnlyControls: state.hostOnlyControls,
              isPlaying: state.isPlaying,
              currentTimeSec: state.currentTimeSec,
              media: state.media,
              sharedWebsiteUrl: state.sharedWebsiteUrl,
              participants: state.participants,
            }
          : prev,
      );
      syncSeqRef.current += 1;
      setSyncSnapshot({
        isPlaying: state.isPlaying,
        currentTimeSec: state.currentTimeSec,
        serverTimeMs: state.serverTimeMs,
        seq: syncSeqRef.current,
      });
    };

    const onSyncTick = (tick: {
      roomId: string;
      isPlaying: boolean;
      currentTimeSec: number;
      serverTimeMs: number;
    }) => {
      if (tick.roomId !== activeRoom.id) return;
      syncSeqRef.current += 1;
      setSyncSnapshot({
        isPlaying: tick.isPlaying,
        currentTimeSec: tick.currentTimeSec,
        serverTimeMs: tick.serverTimeMs,
        seq: syncSeqRef.current,
      });
    };

    const onParticipantsChanged = (payload: {
      roomId: string;
      participants: WatchRoomDetail['participants'];
    }) => {
      if (payload.roomId !== activeRoom.id) return;
      setActiveRoom((prev) => (prev ? { ...prev, participants: payload.participants } : prev));
    };

    const onPermissionsUpdated = (payload: { roomId: string; hostOnlyControls: boolean }) => {
      if (payload.roomId !== activeRoom.id) return;
      setActiveRoom((prev) =>
        prev ? { ...prev, hostOnlyControls: payload.hostOnlyControls } : prev,
      );
    };

    const onRoomMessage = (msg: RoomMessageItem) => {
      if (msg.roomId !== activeRoom.id) return;
      setRoomMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      if (!mobilePanelOpen || activeTab !== 'chat') {
        setUnreadChatCount((c) => c + 1);
      }
    };

    const onRoomReaction = (payload: {
      roomId: string;
      messageId: string;
      userId: string;
      emoji: string;
      added: boolean;
    }) => {
      if (payload.roomId !== activeRoom.id) return;
      setRoomMessages((prev) =>
        prev.map((m) => {
          if (m.id !== payload.messageId) return m;
          const next = [...(m.reactions ?? [])];
          const idx = next.findIndex((r) => r.emoji === payload.emoji);
          if (payload.added) {
            if (idx === -1) next.push({ emoji: payload.emoji, userIds: [payload.userId] });
            else if (!next[idx].userIds.includes(payload.userId)) {
              next[idx] = { ...next[idx], userIds: [...next[idx].userIds, payload.userId] };
            }
          } else if (idx !== -1) {
            const filtered = next[idx].userIds.filter((id) => id !== payload.userId);
            if (filtered.length === 0) next.splice(idx, 1);
            else next[idx] = { ...next[idx], userIds: filtered };
          }
          return { ...m, reactions: next };
        }),
      );
    };

    const onRoomError = (payload: { message?: string }) => {
      if (payload?.message) setErrorMsg(payload.message);
    };

    socket.on('room:state', onRoomState);
    socket.on('room:sync_tick', onSyncTick);
    socket.on('room:participant_joined', onParticipantsChanged);
    socket.on('room:participant_left', onParticipantsChanged);
    socket.on('room:permissions_updated', onPermissionsUpdated);
    socket.on('room:message', onRoomMessage);
    socket.on('room:message_reaction', onRoomReaction);
    socket.on('room:error', onRoomError);

    return () => {
      socket.emit('room:leave', { roomId: activeRoom.id });
      socket.off('connect', joinSyncChannel);
      socket.off('room:state', onRoomState);
      socket.off('room:sync_tick', onSyncTick);
      socket.off('room:participant_joined', onParticipantsChanged);
      socket.off('room:participant_left', onParticipantsChanged);
      socket.off('room:permissions_updated', onPermissionsUpdated);
      socket.off('room:message', onRoomMessage);
      socket.off('room:message_reaction', onRoomReaction);
      socket.off('room:error', onRoomError);
    };
  }, [user, accessToken, activeRoom?.id, activeRoom?.roomCode, mobilePanelOpen, activeTab]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [roomMessages.length]);

  const normalizeWebsite = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  };

  const handleMovieUploaded = (movie: MovieItem) => {
    setMovies((prev) => [movie, ...prev.filter((m) => m.id !== movie.id)]);
    setSelectedSourceType('movie');
    setSelectedMovieId(movie.id);
    setStatusMsg(`Uploaded "${movie.title}" and selected it for Watch Together.`);
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const normalizedUrl =
      selectedSourceType === 'website' ? normalizeWebsite(selectedWebsiteUrl) : null;
    if (normalizedUrl) rememberUrl(normalizedUrl, selectedWebsiteUrl);
    try {
      const res = await roomService.createRoom({
        name: newRoomName.trim() || 'Watch Party',
        movieId: selectedSourceType === 'movie' ? selectedMovieId || null : null,
        videoId: selectedSourceType === 'video' ? selectedVideoId || null : null,
        sharedWebsiteUrl: normalizedUrl,
        isPrivate,
        hostOnlyControls,
      });
      setCreateOpen(false);
      setActiveRoom(res.room);
      setRoomMessages([]);
      setSearchParams({ code: res.room.roomCode });
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to create room');
    }
  };

  const handleSwitchSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom) return;
    const normalizedUrl =
      selectedSourceType === 'website' ? normalizeWebsite(selectedWebsiteUrl) : null;
    if (normalizedUrl) rememberUrl(normalizedUrl, selectedWebsiteUrl);
    try {
      const res = await roomService.updateSource(activeRoom.roomCode, {
        movieId: selectedSourceType === 'movie' ? selectedMovieId || null : null,
        videoId: selectedSourceType === 'video' ? selectedVideoId || null : null,
        sharedWebsiteUrl: normalizedUrl,
      });
      setActiveRoom(res.room);
      setSwitchSourceOpen(false);
      setStatusMsg('Updated room media source.');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to switch media source');
    }
  };

  const handleUpdateSharedWebsite = async (nextUrl: string) => {
    if (!activeRoom) return;
    setErrorMsg(null);
    try {
      const res = await roomService.updateSource(activeRoom.roomCode, {
        movieId: null,
        videoId: null,
        sharedWebsiteUrl: nextUrl,
      });
      setActiveRoom(res.room);
      setStatusMsg(`Loaded ${nextUrl} for everyone in the room.`);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to update shared website');
    }
  };

  const handleLeaveRoom = async () => {
    if (inThisRoomCall) {
      await leaveWatchRoomCall();
    }
    if (activeRoom) {
      await roomService.leaveRoom(activeRoom.roomCode).catch(() => {});
    }
    setActiveRoom(null);
    setRoomMessages([]);
    setSearchParams({});
  };

  const handleToggleHostControls = async () => {
    if (!activeRoom || !isHost) return;
    try {
      const next = !activeRoom.hostOnlyControls;
      await roomService.updatePermissions(activeRoom.roomCode, next);
      setActiveRoom((prev) => (prev ? { ...prev, hostOnlyControls: next } : prev));
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to update permissions');
    }
  };

  const handleSendRoomMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || (!chatInput.trim() && !shareLinkInput.trim())) return;
    try {
      const content = chatInput.trim() || `Shared a link: ${shareLinkInput.trim()}`;
      const msgRes = await roomService.sendMessage(
        activeRoom.roomCode,
        content,
        shareLinkInput.trim() || null,
      );
      setRoomMessages((prev) =>
        prev.some((m) => m.id === msgRes.message.id) ? prev : [...prev, msgRes.message],
      );
      setChatInput('');
      setShareLinkInput('');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to send message');
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || selectedInviteIds.length === 0) return;
    try {
      const res = await roomService.inviteFriends(activeRoom.roomCode, selectedInviteIds);
      setStatusMsg(`Invited ${res.invitedCount} friend(s) to ${res.roomCode}.`);
      setInviteOpen(false);
      setSelectedInviteIds([]);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to send invites');
    }
  };

  const copyInviteLink = async () => {
    if (!activeRoom) return;
    const url = `${window.location.origin}/watch?code=${activeRoom.roomCode}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  if (initializing) {
    return (
      <Card>
        <p className="text-sm text-[#A1A1AA]">Loading Watch Together...</p>
      </Card>
    );
  }

  if (!user) {
    return (
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Badge tone="accent" dot className="mb-2">
            Watch Together
          </Badge>
          <h1 className="text-xl font-extrabold text-white">Sign in to watch together</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Stream movies or videos, talk on LiveKit video/voice calls, and chat in real time inside one unified room.
          </p>
        </div>
        <Button leftIcon={<LogIn className="h-4 w-4" />} onClick={() => navigate('/auth')}>
          Sign In / Register
        </Button>
      </Card>
    );
  }

  // Active Unified 3-in-1 Watch Room
  if (activeRoom) {
    const emitControl = (event: 'room:play' | 'room:pause' | 'room:seek', timeSec: number) => {
      if (!accessToken) return;
      connectSocket(accessToken).emit(event, {
        roomId: activeRoom.id,
        currentTimeSec: timeSec,
      });
    };

    const emitHeartbeat = (timeSec: number, playing: boolean) => {
      if (!accessToken) return;
      connectSocket(accessToken).emit('room:heartbeat', {
        roomId: activeRoom.id,
        currentTimeSec: timeSec,
        isPlaying: playing,
      });
    };

    const sharedLinks = roomMessages.filter((m) => m.sharedUrl);
    const hostParticipant = activeRoom.participants.find((p) => p.userId === activeRoom.hostUserId);

    return (
      <div className="space-y-4 pb-20 lg:pb-4">
        {/* Room Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="success" dot>
                Unified Room
              </Badge>
              <span className="rounded-lg bg-[#191F30] px-2.5 py-0.5 text-xs font-mono text-[#C4B5FD]">
                {activeRoom.roomCode}
              </span>
              <span className="text-xs text-[#A1A1AA]">
                {activeRoom.hostOnlyControls ? 'Host-only controls' : 'Collaborative'}
              </span>
            </div>
            <h1 className="mt-1 text-lg sm:text-2xl font-extrabold text-white truncate">
              {activeRoom.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              leftIcon={copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              onClick={copyInviteLink}
            >
              {copiedCode ? 'Copied' : 'Invite Link'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<UserPlus className="h-3.5 w-3.5" />}
              onClick={() => setInviteOpen(true)}
            >
              Invite
            </Button>
            {isHost && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  onClick={() => setSwitchSourceOpen(true)}
                >
                  Switch Media
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Shield className="h-3.5 w-3.5" />}
                  onClick={handleToggleHostControls}
                >
                  {activeRoom.hostOnlyControls ? 'Unlock' : 'Host-Only'}
                </Button>
              </>
            )}
            <Button
              size="sm"
              variant="danger"
              leftIcon={<LogOut className="h-3.5 w-3.5" />}
              onClick={handleLeaveRoom}
            >
              Leave
            </Button>
          </div>
        </div>

        {statusMsg && (
          <div className="rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/10 px-4 py-2 text-xs text-[#86EFAC]">
            {statusMsg}
          </div>
        )}
        {(errorMsg || callError) && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-2 text-xs text-[#FCA5A5]">
            <span>{errorMsg || callError}</span>
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                clearCallError();
              }}
              className="text-white/80 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}
        {permissionWarning && (
          <div className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-4 py-2 text-xs text-[#FDE68A]">
            {permissionWarning}
          </div>
        )}

        {/* Main Unified Split Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Video Stage + Movie Info + Embedded LiveKit Call Dock */}
          <div className="lg:col-span-8 space-y-4">
            {activeRoom.media ? (
              <SyncVideoPlayer
                src={activeRoom.media.streamUrl}
                poster={activeRoom.media.thumbnailUrl}
                title={activeRoom.media.title}
                canControl={canControl}
                isHost={isHost}
                syncSnapshot={syncSnapshot}
                onPlayCommand={(t) => emitControl('room:play', t)}
                onPauseCommand={(t) => emitControl('room:pause', t)}
                onSeekCommand={(t) => emitControl('room:seek', t)}
                onHeartbeat={isHost ? emitHeartbeat : undefined}
                onPermissionBlocked={() =>
                  setErrorMsg(
                    'Only the room host can control playback while Host-Only Controls are enabled',
                  )
                }
              />
            ) : (
              <SharedWebsiteStage
                sharedWebsiteUrl={activeRoom.sharedWebsiteUrl}
                canUpdateUrl={isHost}
                onUpdateUrl={handleUpdateSharedWebsite}
              />
            )}

            {/* Movie / Video Information Bar */}
            {activeRoom.media && (
              <Card padding="sm" className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone="indigo">{activeRoom.media.kind.toUpperCase()}</Badge>
                    {activeRoom.media.genreOrCategory && (
                      <Badge tone="neutral">{activeRoom.media.genreOrCategory}</Badge>
                    )}
                    <h2 className="text-sm sm:text-base font-bold text-white">
                      {activeRoom.media.title}
                    </h2>
                  </div>
                  <span className="text-xs text-[#A1A1AA]">
                    Host: {hostParticipant?.displayName ?? 'Host'}
                  </span>
                </div>
                {activeRoom.media.description && (
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">
                    {activeRoom.media.description}
                  </p>
                )}
              </Card>
            )}

            {/* Simultaneous LiveKit Call Section */}
            <Card
              padding="sm"
              className={
                floatingCallPip && inThisRoomCall
                  ? 'lg:static fixed bottom-36 right-3 z-30 w-72 sm:w-80 shadow-2xl border-[#8B5CF6]/50 bg-[#131725]/95 backdrop-blur-xl'
                  : 'space-y-3'
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge tone={inThisRoomCall ? 'success' : 'indigo'} dot>
                    {inThisRoomCall
                      ? callConnectionState === ConnectionState.Reconnecting
                        ? 'Call Reconnecting...'
                        : `Live Call (${callParticipants.length})`
                      : 'Room Voice & Video Call'}
                  </Badge>
                </div>

                {!inThisRoomCall ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<PhoneCall className="h-3.5 w-3.5" />}
                      onClick={() => joinWatchRoomCall(activeRoom.roomCode, false)}
                    >
                      Join Audio
                    </Button>
                    <Button
                      size="sm"
                      leftIcon={<Video className="h-3.5 w-3.5" />}
                      onClick={() => joinWatchRoomCall(activeRoom.roomCode, true)}
                    >
                      Join Video Call
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={toggleMic}
                      aria-label={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                        micEnabled
                          ? 'bg-white/[0.08] text-white'
                          : 'bg-[#EF4444]/20 text-[#FCA5A5]'
                      }`}
                    >
                      {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={toggleCamera}
                      aria-label={camEnabled ? 'Turn camera off' : 'Turn camera on'}
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                        camEnabled
                          ? 'bg-[#8B5CF6]/25 text-[#C4B5FD]'
                          : 'bg-white/[0.08] text-[#A1A1AA]'
                      }`}
                    >
                      {camEnabled ? (
                        <Video className="h-4 w-4" />
                      ) : (
                        <VideoOff className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={toggleSpeaker}
                      aria-label={speakerMuted ? 'Unmute speakers' : 'Mute speakers'}
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                        speakerMuted
                          ? 'bg-[#F59E0B]/20 text-[#FDE68A]'
                          : 'bg-white/[0.08] text-white'
                      }`}
                    >
                      {speakerMuted ? (
                        <VolumeX className="h-4 w-4" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFloatingCallPip((v) => !v)}
                      aria-label="Toggle floating call panel"
                      className="lg:hidden flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.08] text-white"
                    >
                      <PictureInPicture2 className="h-4 w-4" />
                    </button>
                    <Button
                      size="sm"
                      variant="danger"
                      leftIcon={<PhoneOff className="h-3.5 w-3.5" />}
                      onClick={leaveWatchRoomCall}
                    >
                      Leave Call
                    </Button>
                  </div>
                )}
              </div>

              {inThisRoomCall && (
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar pt-2 pb-1">
                  {callParticipants.map((p) => (
                    <ParticipantTile
                      key={p.sid}
                      participant={p}
                      compact
                      speakerMuted={speakerMuted}
                    />
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* RIGHT: Collapsible Tabbed Chat + People + Shared Links */}
          <Card padding="none" className="lg:col-span-4 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between border-b border-white/[0.06] bg-[#131725] p-1.5 gap-1">
              <div className="grid grid-cols-3 flex-1 gap-1">
                {(
                  [
                    {
                      id: 'chat',
                      label: unreadChatCount > 0 ? `Chat (${unreadChatCount})` : 'Chat',
                      icon: MessageSquare,
                    },
                    {
                      id: 'people',
                      label: `People (${activeRoom.participants.length})`,
                      icon: Users,
                    },
                    { id: 'shared', label: 'Shared', icon: Link2 },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(tab.id);
                        setMobilePanelOpen(true);
                        if (tab.id === 'chat') setUnreadChatCount(0);
                      }}
                      className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition ${
                        activeTab === tab.id
                          ? 'bg-[#8B5CF6] text-white'
                          : 'text-[#A1A1AA] hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setMobilePanelOpen((o) => !o)}
                aria-label="Toggle chat panel"
                className="lg:hidden flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] text-white"
              >
                {mobilePanelOpen ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronUp className="h-4 w-4" />
                )}
              </button>
            </div>

            <div
              className={`p-4 flex-col justify-between min-h-[340px] max-h-[500px] ${
                mobilePanelOpen ? 'flex' : 'hidden lg:flex'
              }`}
            >
              {activeTab === 'chat' && (
                <>
                  <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                    {roomMessages.length === 0 ? (
                      <p className="text-xs text-[#A1A1AA] text-center py-8">
                        Send messages, emoji reactions, or links while watching and talking together!
                      </p>
                    ) : (
                      roomMessages.map((m) => (
                        <div key={m.id} className="flex items-start gap-2.5">
                          <Avatar
                            initials={m.displayName.slice(0, 2).toUpperCase()}
                            src={m.avatarUrl ?? undefined}
                            size="sm"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="rounded-2xl border border-white/[0.06] bg-[#131725] px-3 py-2 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-[#C4B5FD] truncate">
                                  {m.displayName}
                                </span>
                                <span className="text-[10px] text-[#71717A] shrink-0">
                                  {new Date(m.createdAt).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                              <p className="mt-1 text-white break-words">{m.content}</p>
                              {m.sharedUrl && (
                                <div className="mt-1 flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      isHost
                                        ? handleUpdateSharedWebsite(m.sharedUrl!)
                                        : setPreviewWebsiteUrl(m.sharedUrl!)
                                    }
                                    className="inline-flex items-center gap-1 text-left text-[11px] text-[#A78BFA] underline hover:text-white truncate"
                                  >
                                    <Link2 className="h-3 w-3 shrink-0" />
                                    <span className="truncate">{m.sharedUrl}</span>
                                  </button>
                                  <a
                                    href={m.sharedUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Open in new tab"
                                    className="text-[#A1A1AA] hover:text-white shrink-0"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                </div>
                              )}
                            </div>

                            {/* Emoji Reactions */}
                            <div className="mt-1 flex items-center gap-1 flex-wrap">
                              {(m.reactions ?? []).map((r) => (
                                <button
                                  key={r.emoji}
                                  type="button"
                                  onClick={() =>
                                    roomService.toggleReaction(activeRoom.roomCode, m.id, r.emoji)
                                  }
                                  className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] text-white hover:bg-white/15"
                                >
                                  {r.emoji} {r.userIds.length}
                                </button>
                              ))}
                              {ROOM_EMOJIS.map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() =>
                                    roomService.toggleReaction(activeRoom.roomCode, m.id, emoji)
                                  }
                                  className="rounded-full px-1 text-[11px] opacity-40 hover:opacity-100 transition"
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                    <div ref={chatBottomRef} />
                  </div>

                  <form onSubmit={handleSendRoomMessage} className="mt-3 space-y-2">
                    <input
                      type="url"
                      value={shareLinkInput}
                      onChange={(e) => setShareLinkInput(e.target.value)}
                      placeholder="Optional website URL to share..."
                      className="w-full rounded-xl border border-white/10 bg-[#131725] px-3 py-1.5 text-xs text-white placeholder-[#71717A] focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Message room..."
                        className="flex-1 rounded-xl border border-white/10 bg-[#131725] px-3 py-2 text-xs text-white placeholder-[#71717A] focus:border-[#8B5CF6] focus:outline-none"
                      />
                      <Button type="submit" size="sm" aria-label="Send room message">
                        <Send className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </form>
                </>
              )}

              {activeTab === 'people' && (
                <div className="space-y-2 overflow-y-auto">
                  {activeRoom.participants.map((p) => (
                    <div
                      key={p.userId}
                      className="flex items-center justify-between rounded-xl bg-[#131725] px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <Avatar
                          initials={p.displayName.slice(0, 2).toUpperCase()}
                          src={p.avatarUrl ?? undefined}
                          size="sm"
                        />
                        <div>
                          <p className="text-xs font-semibold text-white">{p.displayName}</p>
                          <p className="text-[11px] text-[#71717A]">@{p.username}</p>
                        </div>
                      </div>
                      {p.role === 'host' && <Badge tone="accent">Host</Badge>}
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'shared' && (
                <div className="space-y-2 overflow-y-auto">
                  {activeRoom.sharedWebsiteUrl && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-3 py-2.5 text-xs text-white">
                      <button
                        type="button"
                        onClick={() => setPreviewWebsiteUrl(activeRoom.sharedWebsiteUrl)}
                        className="truncate text-left hover:underline"
                      >
                        {activeRoom.sharedWebsiteUrl}
                      </button>
                      <a
                        href={activeRoom.sharedWebsiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open in new tab"
                        className="shrink-0 text-[#C4B5FD] hover:text-white"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  )}
                  {sharedLinks.length === 0 && !activeRoom.sharedWebsiteUrl ? (
                    <p className="text-xs text-[#A1A1AA] text-center py-8">
                      No shared website links yet.
                    </p>
                  ) : (
                    sharedLinks.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#131725] px-3 py-2 text-xs text-[#C4B5FD]"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            isHost
                              ? handleUpdateSharedWebsite(item.sharedUrl!)
                              : setPreviewWebsiteUrl(item.sharedUrl!)
                          }
                          className="truncate text-left hover:text-white hover:underline"
                        >
                          {item.sharedUrl}
                        </button>
                        <a
                          href={item.sharedUrl!}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open in new tab"
                          className="shrink-0 text-[#A1A1AA] hover:text-white"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Mobile Sticky Watch-Room Bottom Control Bar */}
        <div className="lg:hidden fixed bottom-16 inset-x-3 z-30 flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#131725]/95 px-3 py-2 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center gap-1.5">
            {inThisRoomCall ? (
              <>
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-label={micEnabled ? 'Mute mic' : 'Unmute mic'}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    micEnabled ? 'bg-white/10 text-white' : 'bg-[#EF4444]/20 text-[#FCA5A5]'
                  }`}
                >
                  {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={toggleCamera}
                  aria-label={camEnabled ? 'Camera off' : 'Camera on'}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    camEnabled ? 'bg-[#8B5CF6]/25 text-[#C4B5FD]' : 'bg-white/10 text-[#A1A1AA]'
                  }`}
                >
                  {camEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={toggleSpeaker}
                  aria-label={speakerMuted ? 'Unmute speakers' : 'Mute speakers'}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white"
                >
                  {speakerMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={leaveWatchRoomCall}
                  aria-label="Leave call"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EF4444] text-white"
                >
                  <PhoneOff className="h-4 w-4" />
                </button>
              </>
            ) : (
              <Button
                size="sm"
                leftIcon={<Video className="h-3.5 w-3.5" />}
                onClick={() => joinWatchRoomCall(activeRoom.roomCode, true)}
              >
                Join Call
              </Button>
            )}
          </div>

          <Button
            size="sm"
            variant="secondary"
            leftIcon={<MessageSquare className="h-3.5 w-3.5" />}
            onClick={() => {
              setActiveTab('chat');
              setMobilePanelOpen((o) => !o);
              setUnreadChatCount(0);
            }}
          >
            {mobilePanelOpen ? 'Hide Chat' : `Chat${unreadChatCount ? ` (${unreadChatCount})` : ''}`}
          </Button>
        </div>

        {/* Invite Friends Modal */}
        <Modal
          open={inviteOpen}
          onClose={() => setInviteOpen(false)}
          title="Invite Friends"
          subtitle={`Share room ${activeRoom.roomCode} with friends`}
        >
          <form onSubmit={handleInviteSubmit} className="space-y-4">
            {friends.length === 0 ? (
              <p className="text-xs text-[#A1A1AA]">
                No friends added yet. You can still share the invitation link directly!
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {friends.map((f) => {
                  const selected = selectedInviteIds.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setSelectedInviteIds((prev) =>
                          prev.includes(f.id) ? prev.filter((id) => id !== f.id) : [...prev, f.id],
                        )
                      }
                      className={`w-full flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                        selected
                          ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-white'
                          : 'border-white/[0.06] bg-[#191F30] text-[#D4D4D8]'
                      }`}
                    >
                      <span>
                        {f.displayName} (@{f.username})
                      </span>
                      {selected && <Badge tone="accent">Selected</Badge>}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setInviteOpen(false)}>
                Close
              </Button>
              <Button type="submit" disabled={selectedInviteIds.length === 0}>
                Send Invites
              </Button>
            </div>
          </form>
        </Modal>

        {/* Switch Room Media Modal (Host Only) */}
        <Modal
          open={switchSourceOpen}
          onClose={() => setSwitchSourceOpen(false)}
          title="Switch Room Content"
          subtitle="Select a different movie, video, or website for everyone in the room"
        >
          <form onSubmit={handleSwitchSource} className="space-y-4">
            <div className="grid grid-cols-3 rounded-xl bg-[#0B0D14] p-1">
              {(['movie', 'video', 'website'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedSourceType(t)}
                  className={`rounded-lg py-2 text-xs font-semibold capitalize ${
                    selectedSourceType === t ? 'bg-[#8B5CF6] text-white' : 'text-[#A1A1AA]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {selectedSourceType === 'movie' && (
              <div className="space-y-2">
                <select
                  value={selectedMovieId}
                  onChange={(e) => setSelectedMovieId(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#191F30] px-3 py-2.5 text-sm text-white"
                >
                  {movies.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title} ({m.genre})
                    </option>
                  ))}
                </select>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    leftIcon={<Upload className="h-3.5 w-3.5" />}
                    onClick={() => setUploadMovieOpen(true)}
                  >
                    Upload Movie
                  </Button>
                </div>
              </div>
            )}

            {selectedSourceType === 'video' && (
              <select
                value={selectedVideoId}
                onChange={(e) => setSelectedVideoId(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#191F30] px-3 py-2.5 text-sm text-white"
              >
                {videos.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.title} ({v.category})
                  </option>
                ))}
              </select>
            )}

            {selectedSourceType === 'website' && (
              <>
                <input
                  type="text"
                  required
                  list="togethr-watch-switch-url-history"
                  value={selectedWebsiteUrl}
                  onChange={(e) => setSelectedWebsiteUrl(e.target.value)}
                  placeholder="https://en.wikipedia.org"
                  className="w-full rounded-xl border border-white/10 bg-[#191F30] px-3 py-2.5 text-sm text-white"
                />
                <datalist id="togethr-watch-switch-url-history">
                  {urlHistory.map((item) => (
                    <option key={item.url} value={item.url} label={item.label} />
                  ))}
                </datalist>
              </>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setSwitchSourceOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Update Content</Button>
            </div>
          </form>
        </Modal>

        <UploadMovieModal
          open={uploadMovieOpen}
          onClose={() => setUploadMovieOpen(false)}
          onUploaded={handleMovieUploaded}
        />

        <Modal
          open={Boolean(previewWebsiteUrl)}
          onClose={() => setPreviewWebsiteUrl(null)}
          title="Integrated Website View"
          subtitle={previewWebsiteUrl ?? ''}
          maxWidthClass="max-w-4xl"
        >
          {previewWebsiteUrl && (
            <div className="space-y-3">
              <InlineWebsiteFrame
                url={previewWebsiteUrl}
                title="Shared Website Integrated View"
                className="h-[60vh]"
              />
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#A1A1AA]">
                  Sites blocking embedding via <code>X-Frame-Options</code>/<code>CSP</code> open via the link on the right.
                </span>
                <a
                  href={previewWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#C4B5FD] hover:text-white shrink-0"
                >
                  <span>Open Tab</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          )}
        </Modal>
      </div>
    );
  }

  // Watch Together Lobby
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Badge tone="accent" dot className="mb-2">
            Watch Together
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Watch Rooms</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Create a private room, watch together in sync, talk via LiveKit video/voice, and chat without leaving playback.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            leftIcon={<Upload className="h-4 w-4" />}
            onClick={() => setUploadMovieOpen(true)}
          >
            Upload Movie
          </Button>
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
            Create Watch Room
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-2.5 text-xs text-[#FCA5A5]">
          {errorMsg}
        </div>
      )}

      <Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            joinRoomByCode(joinCodeInput);
          }}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
        >
          <div className="flex-1">
            <label htmlFor="join-code" className="block text-xs font-medium text-[#A1A1AA] mb-1">
              Join an existing room by code
            </label>
            <input
              id="join-code"
              type="text"
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
              placeholder="Enter room code (e.g. TGR-8A4C2F)"
              className="w-full rounded-xl border border-white/10 bg-[#131725] px-3.5 py-2.5 text-sm font-mono text-white placeholder-[#71717A] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>
          <Button type="submit" className="sm:mt-5" leftIcon={<Tv className="h-4 w-4" />}>
            Join Room
          </Button>
        </form>
      </Card>

      <div className="space-y-3">
        <h2 className="text-base font-bold text-white">Your Active &amp; Recent Rooms</h2>
        {recentRooms.length === 0 ? (
          <Card className="text-center py-8">
            <Film className="h-7 w-7 text-[#A78BFA] mx-auto mb-2" />
            <p className="text-sm font-semibold text-white">No active rooms yet</p>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              Create a Watch Room or enter a friend&apos;s room code above.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentRooms.map((room) => (
              <Card
                key={room.id}
                interactive
                onClick={() => joinRoomByCode(room.roomCode)}
                className="flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge tone="accent">{room.roomCode}</Badge>
                    <span className="text-[11px] text-[#A1A1AA]">
                      {room.participants.length} participant(s)
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-white truncate">{room.name}</h3>
                  <p className="text-xs text-[#A1A1AA] truncate">
                    {room.media?.title || room.sharedWebsiteUrl || 'Watch session'}
                  </p>
                </div>
                <Button size="sm">Rejoin</Button>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create Room Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Watch Room"
        subtitle="Select content and configure room permissions"
      >
        <form onSubmit={handleCreateRoom} className="space-y-4">
          <label className="block">
            <span className="text-xs text-[#A1A1AA]">Room Name</span>
            <input
              type="text"
              required
              value={newRoomName}
              onChange={(e) => setNewRoomName(e.target.value)}
              placeholder="Friday Movie Night"
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#191F30] px-3 py-2.5 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-3 rounded-xl bg-[#0B0D14] p-1">
            {(['movie', 'video', 'website'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedSourceType(t)}
                className={`rounded-lg py-2 text-xs font-semibold capitalize ${
                  selectedSourceType === t ? 'bg-[#8B5CF6] text-white' : 'text-[#A1A1AA]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {selectedSourceType === 'movie' && (
            <div className="space-y-2">
              <select
                value={selectedMovieId}
                onChange={(e) => setSelectedMovieId(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#191F30] px-3 py-2.5 text-sm text-white"
              >
                {movies.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} ({m.genre})
                  </option>
                ))}
              </select>
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  leftIcon={<Upload className="h-3.5 w-3.5" />}
                  onClick={() => setUploadMovieOpen(true)}
                >
                  Upload Movie
                </Button>
              </div>
            </div>
          )}

          {selectedSourceType === 'video' && (
            <select
              value={selectedVideoId}
              onChange={(e) => setSelectedVideoId(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#191F30] px-3 py-2.5 text-sm text-white"
            >
              {videos.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.title} ({v.category})
                </option>
              ))}
            </select>
          )}

          {selectedSourceType === 'website' && (
            <>
              <input
                type="text"
                required
                list="togethr-watch-modal-url-history"
                value={selectedWebsiteUrl}
                onChange={(e) => setSelectedWebsiteUrl(e.target.value)}
                placeholder="https://en.wikipedia.org"
                className="w-full rounded-xl border border-white/10 bg-[#191F30] px-3 py-2.5 text-sm text-white"
              />
              <datalist id="togethr-watch-modal-url-history">
                {urlHistory.map((item) => (
                  <option key={item.url} value={item.url} label={item.label} />
                ))}
              </datalist>
            </>
          )}

          <div className="space-y-2 text-xs text-[#D4D4D8]">
            <label className="flex items-center justify-between">
              <span>Private room (code/invite required)</span>
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="h-4 w-4 accent-[#8B5CF6]"
              />
            </label>
            <label className="flex items-center justify-between">
              <span>Host-only playback controls</span>
              <input
                type="checkbox"
                checked={hostOnlyControls}
                onChange={(e) => setHostOnlyControls(e.target.checked)}
                className="h-4 w-4 accent-[#8B5CF6]"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Launch Room</Button>
          </div>
        </form>
      </Modal>

      <UploadMovieModal
        open={uploadMovieOpen}
        onClose={() => setUploadMovieOpen(false)}
        onUploaded={handleMovieUploaded}
      />
    </div>
  );
};
