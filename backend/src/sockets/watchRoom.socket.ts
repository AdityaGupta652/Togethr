import type { Server, Socket } from 'socket.io';
import { roomModel, type WatchRoomDto } from '../models/room.model.js';
import { canControlPlayback } from '../services/room.service.js';

function buildSyncPayload(room: WatchRoomDto) {
  const updatedMs = new Date(room.stateUpdatedAt).getTime();
  const nowMs = Date.now();
  const elapsedSec = room.isPlaying ? Math.max(0, (nowMs - updatedMs) / 1000) : 0;

  return {
    roomId: room.id,
    roomCode: room.roomCode,
    hostUserId: room.hostUserId,
    hostOnlyControls: room.hostOnlyControls,
    isPlaying: room.isPlaying,
    currentTimeSec: room.currentTimeSec + elapsedSec,
    serverTimeMs: nowMs,
    media: room.media,
    sharedWebsiteUrl: room.sharedWebsiteUrl,
    participants: room.participants,
  };
}

export function registerWatchRoomHandlers(io: Server, socket: Socket, userId: string): void {
  socket.on('room:join', async (payload: { roomCode?: string }) => {
    const code = payload?.roomCode?.trim().toUpperCase();
    if (!code) return;

    try {
      const room = await roomModel.findByCode(code);
      if (!room) {
        socket.emit('room:error', { message: 'Watch room not found or has ended' });
        return;
      }

      const isMember = await roomModel.isActiveParticipant(room.id, userId);
      if (!isMember && room.hostUserId !== userId) {
        socket.emit('room:error', { message: 'Join this room via REST before subscribing to sync' });
        return;
      }

      socket.join(`room:${room.id}`);
      socket.emit('room:state', buildSyncPayload(room));
    } catch {
      socket.emit('room:error', { message: 'Unable to join watch room sync channel' });
    }
  });

  socket.on('room:leave', (payload: { roomId?: string }) => {
    if (payload?.roomId) {
      socket.leave(`room:${payload.roomId}`);
    }
  });

  const handleControl = async (
    event: 'play' | 'pause' | 'seek',
    payload: { roomId?: string; currentTimeSec?: number },
  ) => {
    if (!payload?.roomId) return;
    try {
      const room = await roomModel.findById(payload.roomId);
      if (!room) {
        socket.emit('room:error', { message: 'Watch room not found' });
        return;
      }

      if (!canControlPlayback(room, userId)) {
        socket.emit('room:error', {
          code: 'PERMISSION_DENIED',
          message: 'Only the room host can control playback while Host-Only Controls are enabled',
        });
        return;
      }

      const nextPlaying = event === 'play' ? true : event === 'pause' ? false : room.isPlaying;
      const nextTime =
        typeof payload.currentTimeSec === 'number' && Number.isFinite(payload.currentTimeSec)
          ? Math.max(0, payload.currentTimeSec)
          : room.currentTimeSec;

      await roomModel.updatePlaybackState(room.id, nextPlaying, nextTime);
      const updated = await roomModel.findById(room.id);
      if (updated) {
        io.to(`room:${updated.id}`).emit('room:state', buildSyncPayload(updated));
      }
    } catch {
      socket.emit('room:error', { message: 'Failed to update playback state' });
    }
  };

  socket.on('room:play', (payload: { roomId?: string; currentTimeSec?: number }) =>
    handleControl('play', payload),
  );
  socket.on('room:pause', (payload: { roomId?: string; currentTimeSec?: number }) =>
    handleControl('pause', payload),
  );
  socket.on('room:seek', (payload: { roomId?: string; currentTimeSec?: number }) =>
    handleControl('seek', payload),
  );

  // Periodic authoritative host heartbeat (low-frequency drift correction)
  socket.on(
    'room:heartbeat',
    async (payload: { roomId?: string; currentTimeSec?: number; isPlaying?: boolean }) => {
      if (!payload?.roomId || typeof payload.currentTimeSec !== 'number') return;
      try {
        const room = await roomModel.findById(payload.roomId);
        if (!room || room.hostUserId !== userId) return;

        const nextPlaying =
          typeof payload.isPlaying === 'boolean' ? payload.isPlaying : room.isPlaying;
        await roomModel.updatePlaybackState(room.id, nextPlaying, payload.currentTimeSec);

        socket.to(`room:${room.id}`).emit('room:sync_tick', {
          roomId: room.id,
          isPlaying: nextPlaying,
          currentTimeSec: Math.max(0, payload.currentTimeSec),
          serverTimeMs: Date.now(),
        });
      } catch {
        // Ignore transient heartbeat errors
      }
    },
  );

  socket.on(
    'room:source_change',
    async (payload: {
      roomId?: string;
      movieId?: string | null;
      videoId?: string | null;
      sharedWebsiteUrl?: string | null;
    }) => {
      if (!payload?.roomId) return;
      try {
        const room = await roomModel.findById(payload.roomId);
        if (!room) return;
        if (room.hostUserId !== userId) {
          socket.emit('room:error', { message: 'Only the host can switch the room media source' });
          return;
        }
        await roomModel.updateMediaSource(room.id, {
          movieId: payload.movieId ?? null,
          videoId: payload.videoId ?? null,
          sharedWebsiteUrl: payload.sharedWebsiteUrl ?? null,
        });
        const updated = await roomModel.findById(room.id);
        if (updated) {
          io.to(`room:${updated.id}`).emit('room:state', buildSyncPayload(updated));
        }
      } catch {
        socket.emit('room:error', { message: 'Unable to switch room media' });
      }
    },
  );
}
