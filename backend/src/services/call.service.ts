import { callModel, type CallType } from '../models/call.model.js';
import { roomModel } from '../models/room.model.js';
import { userModel } from '../models/user.model.js';
import { getIO } from '../sockets/socketRegistry.js';
import { newUuid } from '../utils/crypto.js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';
import { mintLiveKitToken } from './livekit.service.js';

export const callService = {
  async initiateCall(
    initiatorId: string,
    callType: Exclude<CallType, 'watch_room'>,
    participantIds: string[],
  ) {
    const others = Array.from(new Set(participantIds.filter((id) => id !== initiatorId)));
    if (others.length === 0) {
      throw badRequest('Select at least one other person to call');
    }

    if ((callType === 'direct_audio' || callType === 'direct_video') && others.length !== 1) {
      throw badRequest('Direct 1:1 calls require exactly one recipient');
    }

    const initiator = await userModel.findById(initiatorId);
    if (!initiator) throw notFound('Caller account not found');

    for (const pid of others) {
      const target = await userModel.findById(pid);
      if (!target) throw notFound(`Participant ${pid} not found`);
    }

    const callId = newUuid();
    const livekitRoomName = `togethr-call-${callId}`;

    // Verify LiveKit credentials before recording ringing call
    const grant = await mintLiveKitToken({
      roomName: livekitRoomName,
      participantIdentity: initiatorId,
      participantName: initiator.display_name,
    });

    await callModel.createCall({
      id: callId,
      callType,
      livekitRoomName,
      initiatorId,
      status: 'ringing',
      participantIds: others,
    });

    const call = await callModel.findById(callId);

    for (const recipientId of others) {
      getIO()?.to(`user:${recipientId}`).emit('call:incoming', {
        callId,
        callType,
        livekitRoomName,
        caller: {
          id: initiator.id,
          username: initiator.username,
          displayName: initiator.display_name,
          avatarUrl: initiator.avatar_url,
        },
      });
    }

    return {
      call,
      livekit: grant,
    };
  },

  async respondToCall(userId: string, callId: string, action: 'accept' | 'decline') {
    const call = await callModel.findById(callId);
    if (!call) throw notFound('Call not found');

    const isMember = await callModel.isParticipant(callId, userId);
    if (!isMember) throw forbidden('You are not a participant in this call');

    if (call.status === 'ended' || call.status === 'declined' || call.status === 'missed') {
      throw badRequest('This call has already ended');
    }

    if (action === 'decline') {
      const isDirect = call.callType === 'direct_audio' || call.callType === 'direct_video';
      if (isDirect) {
        await callModel.updateStatus(callId, 'declined', 0);
      }
      for (const p of call.participants) {
        if (p.userId !== userId) {
          getIO()?.to(`user:${p.userId}`).emit('call:rejected', {
            callId,
            rejectedBy: userId,
          });
        }
      }
      return { callId, action: 'decline' as const };
    }

    const user = await userModel.findById(userId);
    if (!user) throw notFound('User not found');

    const grant = await mintLiveKitToken({
      roomName: call.livekitRoomName,
      participantIdentity: userId,
      participantName: user.display_name,
    });

    await callModel.markParticipantJoined(callId, userId);
    await callModel.updateStatus(callId, 'active');

    for (const p of call.participants) {
      if (p.userId !== userId) {
        getIO()?.to(`user:${p.userId}`).emit('call:accepted', {
          callId,
          acceptedBy: userId,
        });
      }
    }

    const updated = await callModel.findById(callId);
    return {
      callId,
      action: 'accept' as const,
      call: updated,
      livekit: grant,
    };
  },

  async getCallToken(userId: string, callId: string) {
    const call = await callModel.findById(callId);
    if (!call) throw notFound('Call not found');

    const isMember = await callModel.isParticipant(callId, userId);
    if (!isMember) throw forbidden('You are not authorized to join this call');

    if (call.status === 'ended' || call.status === 'declined' || call.status === 'missed') {
      throw badRequest('Call has already ended');
    }

    const user = await userModel.findById(userId);
    if (!user) throw notFound('User not found');

    return mintLiveKitToken({
      roomName: call.livekitRoomName,
      participantIdentity: userId,
      participantName: user.display_name,
    });
  },

  async getWatchRoomCallToken(userId: string, roomCode: string) {
    const room = await roomModel.findByCode(roomCode);
    if (!room) throw notFound('Watch room not found');

    const isMember = await roomModel.isActiveParticipant(room.id, userId);
    if (!isMember && room.hostUserId !== userId) {
      throw forbidden('Join the Watch Room before joining its call');
    }

    const user = await userModel.findById(userId);
    if (!user) throw notFound('User not found');

    let activeCall = await callModel.findActiveWatchRoomCall(room.id);
    if (!activeCall) {
      const livekitRoomName = `togethr-watch-${room.id}`;
      const grant = await mintLiveKitToken({
        roomName: livekitRoomName,
        participantIdentity: userId,
        participantName: user.display_name,
      });
      const callId = await callModel.createCall({
        callType: 'watch_room',
        livekitRoomName,
        initiatorId: userId,
        watchRoomId: room.id,
        status: 'active',
        participantIds: room.participants.map((p) => p.userId),
      });
      activeCall = await callModel.findById(callId);
      return { call: activeCall, livekit: grant };
    }

    const grant = await mintLiveKitToken({
      roomName: activeCall.livekitRoomName,
      participantIdentity: userId,
      participantName: user.display_name,
    });
    await callModel.markParticipantJoined(activeCall.id, userId);
    return { call: activeCall, livekit: grant };
  },

  async endCall(userId: string, callId: string) {
    const call = await callModel.findById(callId);
    if (!call) throw notFound('Call not found');

    const isMember = await callModel.isParticipant(callId, userId);
    if (!isMember) throw forbidden('You are not a participant in this call');

    const startedMs = new Date(call.startedAt).getTime();
    const durationSec = Math.max(0, Math.round((Date.now() - startedMs) / 1000));
    await callModel.updateStatus(callId, 'ended', durationSec);

    for (const p of call.participants) {
      getIO()?.to(`user:${p.userId}`).emit('call:ended', {
        callId,
        endedBy: userId,
        durationSec,
      });
    }
    return { callId, status: 'ended' as const, durationSec };
  },

  listHistory(userId: string) {
    return callModel.listHistoryForUser(userId);
  },
};
