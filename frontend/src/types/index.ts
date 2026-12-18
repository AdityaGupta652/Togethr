export type NavSectionId =
  | 'home'
  | 'explore'
  | 'movies'
  | 'videos'
  | 'images'
  | 'watch'
  | 'chats'
  | 'calls'
  | 'profile';

export interface FriendPresence {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string;
  initials: string;
  status: 'online' | 'watching' | 'in_call' | 'offline';
  activityLabel?: string;
}

export interface WatchRoomPreview {
  id: string;
  code: string;
  name: string;
  hostName: string;
  contentTitle: string;
  contentType: 'movie' | 'video' | 'website';
  participantCount: number;
  isLiveCallActive: boolean;
  accentGradient: string;
}

export interface WebsitePreview {
  id: string;
  name: string;
  url: string;
  category:
    | 'Movies & Entertainment'
    | 'Music'
    | 'Gaming'
    | 'Educational'
    | 'Video Platforms'
    | 'Interactive';
  description: string;
  embedAllowed: boolean;
  badgeColor: string;
  isFavourite?: boolean;
}

export interface MediaPreviewItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  durationOrMeta: string;
  kind: 'movie' | 'video' | 'image';
  gradient: string;
  sourceLabel?: string;
}

export type PrivacyLevel = 'everyone' | 'friends' | 'nobody';

export interface AuthUser {
  id: string;
  email: string;
  isEmailVerified: boolean;
  oauthProvider: 'local' | 'google';
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  privacyOnlineStatus: PrivacyLevel;
  privacyWatchHistory: PrivacyLevel;
  privacyWatchlist: PrivacyLevel;
  allowFriendRequests: boolean;
  createdAt: string;
}

export interface SessionInfo {
  id: string;
  deviceLabel: string | null;
  userAgent: string | null;
  ipAddress: string | null;
  lastUsedAt: string;
  createdAt: string;
  isCurrent: boolean;
}

export interface WebsiteItem {
  id: string;
  name: string;
  url: string;
  category:
    | 'Movies & Entertainment'
    | 'Music'
    | 'Gaming'
    | 'Educational'
    | 'Video Platforms'
    | 'Interactive'
    | 'Other';
  description: string;
  logoUrl: string | null;
  embedAllowed: boolean;
  isRecommended: boolean;
  isFavourite: boolean;
}

export interface MovieItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  genre: string;
  releaseYear: number | null;
  durationSec: number;
  thumbnailUrl: string;
  streamUrl: string;
  licenseType: string;
  isFeatured: boolean;
  inWatchlist: boolean;
}

export interface VideoItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  creatorName: string;
  durationSec: number;
  thumbnailUrl: string;
  streamUrl: string;
  licenseType: string;
  isTrending: boolean;
  isFavourite: boolean;
}

export interface VideoPlaylist {
  id: string;
  title: string;
  isPublic: boolean;
  itemCount: number;
}

export interface ImageItem {
  id: string;
  title: string;
  category: string;
  description: string | null;
  imageUrl: string;
  thumbnailUrl: string;
  width: number | null;
  height: number | null;
  downloadAllowed: boolean;
  isTrending: boolean;
  isFavourite: boolean;
}

export interface ImageCollection {
  id: string;
  title: string;
  isPublic: boolean;
  itemCount: number;
}

export interface WatchHistoryItem {
  id: string;
  movieId: string | null;
  videoId: string | null;
  title: string;
  thumbnailUrl: string;
  progressSec: number;
  completed: boolean;
  watchedAt: string;
}

export interface PublicUserSummary {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  lastSeenAt: string | null;
  allowFriendRequests: boolean;
}

export interface FriendItem {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  lastSeenAt: string | null;
  privacyOnlineStatus: PrivacyLevel;
  isOnline: boolean;
}

export interface FriendRequestItem {
  id: string;
  senderId: string;
  receiverId: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  createdAt: string;
  direction: 'incoming' | 'outgoing';
  otherUser: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

export interface ConversationParticipant {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: 'admin' | 'member';
  lastReadAt: string | null;
}

export interface ConversationItem {
  id: string;
  type: 'direct' | 'group';
  title: string | null;
  disappearingTtlSec: number | null;
  updatedAt: string;
  unreadCount: number;
  participants: ConversationParticipant[];
}

export interface MessageAttachment {
  id: string;
  mediaKind: 'image' | 'video';
  mimeType: string;
  byteSize: number;
  encryptedKeyIvJson: string | null;
}

export interface MessageReaction {
  emoji: string;
  userIds: string[];
}

export interface MessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  senderUsername: string;
  senderDisplayName: string;
  messageType: 'text' | 'image' | 'video' | 'link' | 'media_share';
  ciphertext: string;
  encryptionHeader: Record<string, unknown> | null;
  isE2ee: boolean;
  sharedLinkUrl: string | null;
  expiresAt: string | null;
  createdAt: string;
  attachments: MessageAttachment[];
  reactions: MessageReaction[];
}

export interface SharedMediaItem {
  attachmentId?: string;
  messageId: string;
  senderId: string;
  mediaKind?: 'image' | 'video';
  mimeType?: string;
  byteSize?: number;
  isE2ee?: boolean;
  url?: string;
  createdAt: string;
}

export interface RoomParticipant {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: 'host' | 'cohost' | 'viewer';
  joinedAt: string;
}

export interface RoomMedia {
  kind: 'movie' | 'video';
  id: string;
  title: string;
  description?: string | null;
  genreOrCategory?: string | null;
  streamUrl: string;
  thumbnailUrl: string;
  durationSec: number;
}

export interface WatchRoomDetail {
  id: string;
  roomCode: string;
  name: string;
  hostUserId: string;
  isPrivate: boolean;
  hostOnlyControls: boolean;
  isPlaying: boolean;
  currentTimeSec: number;
  stateUpdatedAt: string;
  sharedWebsiteUrl: string | null;
  media: RoomMedia | null;
  participants: RoomParticipant[];
  createdAt: string;
}

export interface RoomMessageReaction {
  emoji: string;
  userIds: string[];
}

export interface RoomMessageItem {
  id: string;
  roomId: string;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  content: string;
  sharedUrl: string | null;
  createdAt: string;
  reactions?: RoomMessageReaction[];
}

export interface RoomSyncState {
  roomId: string;
  roomCode: string;
  hostUserId: string;
  hostOnlyControls: boolean;
  isPlaying: boolean;
  currentTimeSec: number;
  serverTimeMs: number;
  media: RoomMedia | null;
  sharedWebsiteUrl: string | null;
  participants: RoomParticipant[];
}

export type CallType =
  | 'direct_audio'
  | 'direct_video'
  | 'group_audio'
  | 'group_video'
  | 'watch_room';

export type CallStatus = 'ringing' | 'active' | 'ended' | 'missed' | 'declined';

export interface CallParticipantRecord {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  joinedAt: string | null;
  leftAt: string | null;
}

export interface CallRecord {
  id: string;
  callType: CallType;
  livekitRoomName: string;
  initiatorId: string;
  watchRoomId: string | null;
  status: CallStatus;
  startedAt: string;
  endedAt: string | null;
  durationSec: number | null;
  participants: CallParticipantRecord[];
}

export interface LiveKitGrant {
  livekitUrl: string;
  token: string;
  roomName: string;
}

export interface IncomingCallPayload {
  callId: string;
  callType: Exclude<CallType, 'watch_room'>;
  livekitRoomName: string;
  caller: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}
