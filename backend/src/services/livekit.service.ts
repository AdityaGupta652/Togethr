import { AccessToken } from 'livekit-server-sdk';
import { env } from '../config/env.js';
import { serviceUnavailable } from '../utils/errors.js';

const PLACEHOLDER_LIVEKIT_HOSTS = ['your-livekit-instance', 'your-actual-project'];

export function isLiveKitConfigured(): boolean {
  const url = env.LIVEKIT_URL.trim();
  if (!url || !env.LIVEKIT_API_KEY || !env.LIVEKIT_API_SECRET) {
    return false;
  }
  return !PLACEHOLDER_LIVEKIT_HOSTS.some((marker) => url.includes(marker));
}

export async function mintLiveKitToken(input: {
  roomName: string;
  participantIdentity: string;
  participantName: string;
}): Promise<{ livekitUrl: string; token: string; roomName: string }> {
  if (!isLiveKitConfigured()) {
    throw serviceUnavailable(
      'LiveKit calling requires LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET in backend/.env',
    );
  }

  const at = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, {
    identity: input.participantIdentity,
    name: input.participantName,
    ttl: '15m',
  });

  at.addGrant({
    roomJoin: true,
    room: input.roomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  const token = await at.toJwt();
  return {
    livekitUrl: env.LIVEKIT_URL,
    token,
    roomName: input.roomName,
  };
}
