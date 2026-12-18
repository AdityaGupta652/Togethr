import { apiRequest } from './apiClient';
import type { CallRecord, CallType, LiveKitGrant } from '@/types';

export const callService = {
  getStatus() {
    return apiRequest<{ livekitConfigured: boolean }>('/calls/status', {
      skipAuthRefresh: true,
    });
  },

  initiateCall(callType: Exclude<CallType, 'watch_room'>, participantIds: string[]) {
    return apiRequest<{ call: CallRecord; livekit: LiveKitGrant }>('/calls/initiate', {
      method: 'POST',
      body: JSON.stringify({ callType, participantIds }),
    });
  },

  respondToCall(callId: string, action: 'accept' | 'decline') {
    return apiRequest<{
      callId: string;
      action: 'accept' | 'decline';
      call?: CallRecord;
      livekit?: LiveKitGrant;
    }>(`/calls/${encodeURIComponent(callId)}/respond`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
  },

  getWatchRoomCallToken(roomCode: string) {
    return apiRequest<{ call: CallRecord; livekit: LiveKitGrant }>(
      `/calls/watch-room/${encodeURIComponent(roomCode)}/token`,
      { method: 'POST' },
    );
  },

  endCall(callId: string) {
    return apiRequest<{ callId: string; status: string; durationSec: number }>(
      `/calls/${encodeURIComponent(callId)}/end`,
      { method: 'POST' },
    );
  },

  listHistory() {
    return apiRequest<{ calls: CallRecord[] }>('/calls/history');
  },
};
