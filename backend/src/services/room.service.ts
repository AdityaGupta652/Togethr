import crypto from 'node:crypto';
import { mediaModel } from '../models/media.model.js';
import { roomModel, type WatchRoomDto } from '../models/room.model.js';
import { getIO } from '../sockets/socketRegistry.js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `TGR-${suffix}`;
}

export function canControlPlayback(room: WatchRoomDto, userId: string): boolean {
  if (room.hostUserId === userId) return true;
  if (!room.hostOnlyControls) {
    return room.participants.some((p) => p.userId === userId);
  }
  const participant = room.participants.find((p) => p.userId === userId);
  return participant?.role === 'cohost';
}

export const roomService = {
  async createRoom(
    hostUserId: string,
    input: {
      name: string;
      movieId?: string | null;
      videoId?: string | null;
      sharedWebsiteUrl?: string | null;
      isPrivate: boolean;
      hostOnlyControls: boolean;
    },
  ): Promise<WatchRoomDto> {
    if (input.movieId) {
      const movie = await mediaModel.findMovieById(input.movieId);
      if (!movie) throw notFound('Selected movie not found');
    }
    if (input.videoId) {
      const video = await mediaModel.findVideoById(input.videoId);
      if (!video) throw notFound('Selected video not found');
    }

    let roomCode = generateRoomCode();
    // Retry once on rare collision
    const existing = await roomModel.findByCode(roomCode);
    if (existing) {
      roomCode = generateRoomCode();
    }

    const roomId = await roomModel.createRoom({
      roomCode,
      name: input.name,
      hostUserId,
      movieId: input.movieId ?? null,
      videoId: input.videoId ?? null,
      sharedWebsiteUrl: input.sharedWebsiteUrl ?? null,
      isPrivate: input.isPrivate,
      hostOnlyControls: input.hostOnlyControls,
    });

    const created = await roomModel.findById(roomId);
    if (!created) throw new Error('Failed to load newly created watch room');
    return created;
  },

  listRecentRooms(userId: string) {
    return roomModel.listRecentRoomsForUser(userId);
  },

  async getRoomByCode(userId: string, roomCode: string): Promise<WatchRoomDto> {
    const room = await roomModel.findByCode(roomCode);
    if (!room) throw notFound('Watch room not found or has ended');

    if (room.isPrivate) {
      const isParticipant = await roomModel.isActiveParticipant(room.id, userId);
      if (!isParticipant && room.hostUserId !== userId) {
        throw forbidden('Join this private room with its invitation code to view details');
      }
    }
    return room;
  },

  async joinRoom(userId: string, roomCode: string): Promise<WatchRoomDto> {
    const room = await roomModel.findByCode(roomCode);
    if (!room) throw notFound('Watch room not found or has ended');

    const role = room.hostUserId === userId ? 'host' : 'viewer';
    await roomModel.addOrRejoinParticipant(room.id, userId, role);

    const updated = await roomModel.findById(room.id);
    if (!updated) throw notFound('Room no longer exists');

    getIO()?.to(`room:${updated.id}`).emit('room:participant_joined', {
      roomId: updated.id,
      participants: updated.participants,
    });
    return updated;
  },

  async leaveRoom(userId: string, roomCode: string): Promise<{ left: boolean }> {
    const room = await roomModel.findByCode(roomCode);
    if (!room) throw notFound('Watch room not found');

    await roomModel.markParticipantLeft(room.id, userId);
    const updated = await roomModel.findById(room.id);
    if (updated) {
      getIO()?.to(`room:${updated.id}`).emit('room:participant_left', {
        roomId: updated.id,
        userId,
        participants: updated.participants,
      });
    }
    return { left: true };
  },

  async inviteFriends(userId: string, roomCode: string, friendIds: string[]) {
    const room = await roomModel.findByCode(roomCode);
    if (!room) throw notFound('Watch room not found');

    const isMember = await roomModel.isActiveParticipant(room.id, userId);
    if (!isMember && room.hostUserId !== userId) {
      throw forbidden('Only room participants can send invitations');
    }

    const targets = friendIds.filter((id) => id !== userId);
    if (targets.length === 0) throw badRequest('Select at least one friend to invite');

    await roomModel.createInviteNotifications(room.id, room.roomCode, room.name, userId, targets);
    for (const fid of targets) {
      getIO()?.to(`user:${fid}`).emit('notification:new', {
        type: 'room_invite',
        roomId: room.id,
        roomCode: room.roomCode,
        roomName: room.name,
        inviterId: userId,
      });
    }
    return { invitedCount: targets.length, roomCode: room.roomCode };
  },

  async updatePermissions(userId: string, roomCode: string, hostOnlyControls: boolean) {
    const room = await roomModel.findByCode(roomCode);
    if (!room) throw notFound('Watch room not found');

    if (room.hostUserId !== userId) {
      throw forbidden('Only the room host can change playback permissions');
    }

    await roomModel.updatePermissions(room.id, hostOnlyControls);
    getIO()?.to(`room:${room.id}`).emit('room:permissions_updated', {
      roomId: room.id,
      hostOnlyControls,
    });
    return { roomCode: room.roomCode, hostOnlyControls };
  },

  async listRoomMessages(userId: string, roomCode: string) {
    const room = await roomModel.findByCode(roomCode);
    if (!room) throw notFound('Watch room not found');

    const isMember = await roomModel.isActiveParticipant(room.id, userId);
    if (!isMember && room.hostUserId !== userId) {
      throw forbidden('Join the room to read room messages');
    }
    return roomModel.listRoomMessages(room.id);
  },

  async sendRoomMessage(
    userId: string,
    roomCode: string,
    content: string,
    sharedUrl?: string | null,
  ) {
    const room = await roomModel.findByCode(roomCode);
    if (!room) throw notFound('Watch room not found');

    const isMember = await roomModel.isActiveParticipant(room.id, userId);
    if (!isMember && room.hostUserId !== userId) {
      throw forbidden('Join the room to send room messages');
    }

    const msg = await roomModel.createRoomMessage({
      roomId: room.id,
      userId,
      content,
      sharedUrl: sharedUrl ?? null,
    });

    getIO()?.to(`room:${room.id}`).emit('room:message', msg);
    if (msg.sharedUrl) {
      getIO()?.to(`room:${room.id}`).emit('room:link_shared', {
        roomId: room.id,
        sharedUrl: msg.sharedUrl,
        sharedBy: msg.displayName,
      });
    }
    return msg;
  },

  async toggleRoomReaction(
    userId: string,
    roomCode: string,
    messageId: string,
    emoji: string,
  ) {
    const room = await roomModel.findByCode(roomCode);
    if (!room) throw notFound('Watch room not found');

    const isMember = await roomModel.isActiveParticipant(room.id, userId);
    if (!isMember && room.hostUserId !== userId) {
      throw forbidden('Join the room to react to messages');
    }

    const msg = await roomModel.findRoomMessageById(messageId);
    if (!msg || String(msg.room_id) !== room.id) {
      throw notFound('Room message not found');
    }

    const added = await roomModel.toggleRoomReaction(messageId, userId, emoji);
    getIO()?.to(`room:${room.id}`).emit('room:message_reaction', {
      roomId: room.id,
      messageId,
      userId,
      emoji,
      added,
    });
    return { messageId, emoji, added };
  },

  async updateSource(
    userId: string,
    roomCode: string,
    patch: { movieId?: string | null; videoId?: string | null; sharedWebsiteUrl?: string | null },
  ) {
    const room = await roomModel.findByCode(roomCode);
    if (!room) throw notFound('Watch room not found');
    if (room.hostUserId !== userId) {
      throw forbidden('Only the room host can switch media content');
    }

    if (patch.movieId) {
      const movie = await mediaModel.findMovieById(patch.movieId);
      if (!movie) throw notFound('Selected movie not found');
    }
    if (patch.videoId) {
      const video = await mediaModel.findVideoById(patch.videoId);
      if (!video) throw notFound('Selected video not found');
    }

    await roomModel.updateMediaSource(room.id, patch);
    const updated = await roomModel.findById(room.id);
    if (updated) {
      getIO()?.to(`room:${updated.id}`).emit('room:state', {
        roomId: updated.id,
        roomCode: updated.roomCode,
        hostUserId: updated.hostUserId,
        hostOnlyControls: updated.hostOnlyControls,
        isPlaying: updated.isPlaying,
        currentTimeSec: updated.currentTimeSec,
        serverTimeMs: Date.now(),
        media: updated.media,
        sharedWebsiteUrl: updated.sharedWebsiteUrl,
        participants: updated.participants,
      });
    }
    return updated;
  },
};
