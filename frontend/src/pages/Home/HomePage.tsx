import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Compass,
  ExternalLink,
  Film,
  LayoutPanelTop,
  MessageCircle,
  PhoneCall,
  Play,
  Plus,
  Sparkles,
  Tv,
  Users,
} from 'lucide-react';
import { ActionCard } from '@/components/cards/ActionCard';
import { Avatar } from '@/components/common/Avatar';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Modal } from '@/components/common/Modal';
import { SectionHeader } from '@/components/common/SectionHeader';
import { useAuth } from '@/context/AuthContext';
import {
  STARTER_FRIENDS,
  STARTER_MEDIA,
  STARTER_ROOMS,
  STARTER_WEBSITES,
} from '@/data/phase1Showcase';
import { roomService } from '@/services/roomService';
import { socialService } from '@/services/socialService';
import type { FriendItem, WatchRoomDetail } from '@/types';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [roomCode, setRoomCode] = useState('');

  const [liveFriends, setLiveFriends] = useState<FriendItem[] | null>(null);
  const [liveRooms, setLiveRooms] = useState<WatchRoomDetail[] | null>(null);

  useEffect(() => {
    if (!user) {
      setLiveFriends(null);
      setLiveRooms(null);
      return;
    }
    Promise.all([
      socialService.listFriends().catch(() => null),
      roomService.listRecent().catch(() => null),
    ]).then(([fRes, rRes]) => {
      if (fRes) setLiveFriends(fRes.friends);
      if (rRes) setLiveRooms(rRes.rooms);
    });
  }, [user]);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setJoinModalOpen(false);
    navigate(`/watch${roomCode.trim() ? `?code=${encodeURIComponent(roomCode.trim())}` : ''}`);
  };

  const onlineCount = liveFriends
    ? liveFriends.filter((f) => f.isOnline).length
    : STARTER_FRIENDS.filter((f) => f.status !== 'offline').length;

  return (
    <div className="space-y-8">
      {/* Welcome Hero */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-[#191F30] via-[#131725] to-[#0E111B] p-5 sm:p-8 shadow-card"
      >
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#8B5CF6]/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-[#6366F1]/15 blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <Badge tone="accent" dot className="mb-3">
              Unified Social Entertainment
            </Badge>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white">
              Everything is better together.
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-[#A1A1AA] leading-relaxed">
              Discover something amazing. Share it with your people. Stream movies and videos,
              explore websites, video call, and message in one connected space.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button
                leftIcon={<Sparkles className="h-4 w-4" />}
                onClick={() => navigate('/watch')}
              >
                Create Watch Room
              </Button>
              <Button
                variant="secondary"
                leftIcon={<Tv className="h-4 w-4" />}
                onClick={() => setJoinModalOpen(true)}
              >
                Join with Code
              </Button>
              <Button
                variant="ghost"
                leftIcon={<Compass className="h-4 w-4" />}
                onClick={() => navigate('/explore')}
              >
                Explore Websites
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-[#0B0D14]/65 px-4 py-3.5 backdrop-blur-md self-start lg:self-center">
            <div className="flex -space-x-2.5">
              {STARTER_FRIENDS.slice(0, 4).map((friend) => (
                <Avatar
                  key={friend.id}
                  initials={friend.initials}
                  colorClass={friend.avatarColor}
                  size="sm"
                  className="ring-2 ring-[#0B0D14]"
                />
              ))}
            </div>
            <div>
              <p className="text-xs font-semibold text-white">
                {onlineCount} friend{onlineCount === 1 ? '' : 's'} active
              </p>
              <p className="text-[11px] text-[#A1A1AA]">
                {liveRooms ? `${liveRooms.length} room(s)` : 'Preview mode'}
              </p>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Primary Action Cards */}
      <section className="space-y-4">
        <SectionHeader
          title="Jump right in"
          subtitle="Start an experience or pick up with your circle"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <ActionCard
            title="Watch Together"
            description="Create a private room, sync playback, and talk live while watching."
            bullets={['Create room', 'LiveKit call', 'Room chat']}
            icon={<Tv className="h-5 w-5" />}
            accentClass="bg-gradient-to-br from-[#8B5CF6] to-[#6366F1]"
            badgeText="Unified"
            onClick={() => navigate('/watch')}
          />
          <ActionCard
            title="Explore Websites"
            description="Browse curated streaming, music, gaming, and interactive platforms."
            bullets={['Curated directory', 'Bookmarks', 'Safe embed']}
            icon={<Compass className="h-5 w-5" />}
            accentClass="bg-gradient-to-br from-[#6366F1] to-sky-500"
            onClick={() => navigate('/explore')}
          />
          <ActionCard
            title="Video & Voice Calls"
            description="Launch 1:1 or group calls powered by low-latency LiveKit WebRTC."
            bullets={['1:1 calls', 'Group SFU', 'Floating pill']}
            icon={<PhoneCall className="h-5 w-5" />}
            accentClass="bg-gradient-to-br from-emerald-500 to-teal-600"
            onClick={() => navigate('/calls')}
          />
          <ActionCard
            title="Encrypted Chats"
            description="Send E2EE messages, reactions, encrypted images, and videos privately."
            bullets={['WebCrypto E2EE', 'Media tabs', 'Online status']}
            icon={<MessageCircle className="h-5 w-5" />}
            accentClass="bg-gradient-to-br from-fuchsia-500 to-[#8B5CF6]"
            onClick={() => navigate('/chats')}
          />
        </div>
      </section>

      {/* Friends Currently Online */}
      <section className="space-y-4">
        <SectionHeader
          title="Friends"
          subtitle={liveFriends ? 'Your live friend network' : 'Sign in to see live friends'}
          actionLabel="Manage friends"
          onAction={() => navigate('/profile')}
        />
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
          {liveFriends ? (
            liveFriends.length === 0 ? (
              <Card padding="sm" className="w-full text-xs text-[#A1A1AA]">
                No friends added yet. Search and add friends in your Profile!
              </Card>
            ) : (
              liveFriends.map((friend) => (
                <Card
                  key={friend.id}
                  interactive
                  padding="sm"
                  onClick={() => navigate('/chats')}
                  className="min-w-[172px] shrink-0 flex items-center gap-3"
                >
                  <Avatar
                    initials={friend.displayName.slice(0, 2).toUpperCase()}
                    src={friend.avatarUrl ?? undefined}
                    size="md"
                    status={friend.isOnline ? 'online' : 'offline'}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">
                      {friend.displayName}
                    </p>
                    <p className="text-[11px] text-[#A1A1AA] truncate">
                      {friend.isOnline ? 'Online' : `@${friend.username}`}
                    </p>
                  </div>
                </Card>
              ))
            )
          ) : (
            STARTER_FRIENDS.map((friend) => (
              <Card
                key={friend.id}
                interactive
                padding="sm"
                onClick={() => navigate('/auth')}
                className="min-w-[164px] sm:min-w-[184px] shrink-0 flex items-center gap-3"
              >
                <Avatar
                  initials={friend.initials}
                  colorClass={friend.avatarColor}
                  size="md"
                  status={friend.status}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{friend.displayName}</p>
                  <p className="text-[11px] text-[#A1A1AA] truncate">{friend.activityLabel}</p>
                </div>
              </Card>
            ))
          )}
        </div>
      </section>

      {/* Active & Recently Joined Rooms */}
      <section className="space-y-4">
        <SectionHeader
          title="Watch rooms"
          subtitle="Stream together with live video call and room chat"
          actionLabel="All rooms"
          onAction={() => navigate('/watch')}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {liveRooms && liveRooms.length > 0
            ? liveRooms.slice(0, 2).map((room) => (
                <Card
                  key={room.id}
                  interactive
                  onClick={() => navigate(`/watch?code=${room.roomCode}`)}
                  className="bg-gradient-to-br from-[#8B5CF6]/25 via-[#6366F1]/15 to-[#191F30]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge tone="success" dot>
                          Active Room
                        </Badge>
                        <span className="text-xs font-mono text-[#A1A1AA]">{room.roomCode}</span>
                      </div>
                      <h3 className="mt-2.5 text-base font-bold text-white">{room.name}</h3>
                      <p className="mt-1 text-xs text-[#D4D4D8]">
                        {room.media?.title || room.sharedWebsiteUrl || 'Watch Together Session'}
                      </p>
                    </div>
                    <Button size="sm" leftIcon={<Play className="h-3.5 w-3.5" />}>
                      Join
                    </Button>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-xs text-[#A1A1AA] border-t border-white/[0.08] pt-3">
                    <span>{room.hostOnlyControls ? 'Host-only controls' : 'Collaborative'}</span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-[#C4B5FD]" />
                      {room.participants.length} participant(s)
                    </span>
                  </div>
                </Card>
              ))
            : STARTER_ROOMS.map((room) => (
                <Card
                  key={room.id}
                  interactive
                  onClick={() => navigate(`/watch?code=${room.code}`)}
                  className={`bg-gradient-to-br ${room.accentGradient}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge tone="neutral">Sample Room</Badge>
                        <span className="text-xs font-mono text-[#A1A1AA]">{room.code}</span>
                      </div>
                      <h3 className="mt-2.5 text-base font-bold text-white">{room.name}</h3>
                      <p className="mt-1 text-xs text-[#D4D4D8]">{room.contentTitle}</p>
                    </div>
                    <Button size="sm" leftIcon={<Play className="h-3.5 w-3.5" />}>
                      Open
                    </Button>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-xs text-[#A1A1AA] border-t border-white/[0.08] pt-3">
                    <span>Hosted by {room.hostName}</span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-[#C4B5FD]" />
                      {room.participantCount} in room
                    </span>
                  </div>
                </Card>
              ))}
        </div>
      </section>

      {/* Trending Content & Recommended Websites */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 space-y-4">
          <SectionHeader
            title="Discover Movies, Videos & Images"
            subtitle="Open directly or launch inside a Watch Room"
            actionLabel="Browse Movies"
            onAction={() => navigate('/movies')}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {STARTER_MEDIA.slice(0, 4).map((item) => (
              <Card
                key={item.id}
                interactive
                padding="none"
                onClick={() =>
                  navigate(
                    item.kind === 'movie'
                      ? '/movies'
                      : item.kind === 'video'
                        ? '/videos'
                        : '/images',
                  )
                }
                className="overflow-hidden"
              >
                <div
                  className={`h-28 bg-gradient-to-br ${item.gradient} p-4 flex flex-col justify-between`}
                >
                  <div className="flex items-center justify-between">
                    <Badge tone="neutral">{item.category}</Badge>
                    {item.sourceLabel && (
                      <span className="text-[11px] font-medium text-white/80">
                        {item.sourceLabel}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-white">
                    <Film className="h-4 w-4 text-[#C4B5FD]" />
                    <span className="text-sm font-bold truncate">{item.title}</span>
                  </div>
                </div>
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-[#A1A1AA] truncate">{item.subtitle}</p>
                    <p className="mt-0.5 text-[11px] text-[#71717A]">{item.durationOrMeta}</p>
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-white">
                    <Plus className="h-4 w-4" />
                  </span>
                </div>
              </Card>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader
            title="Recommended websites"
            subtitle="Open safely in a new tab or embed"
            actionLabel="Explore"
            onAction={() => navigate('/explore')}
          />
          <div className="space-y-3">
            {STARTER_WEBSITES.slice(0, 3).map((site) => (
              <Card key={site.id} padding="sm" className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{site.name}</p>
                  <p className="mt-0.5 text-xs text-[#A1A1AA] line-clamp-2">{site.description}</p>
                  <span
                    className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${site.badgeColor}`}
                  >
                    {site.category}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate(`/explore?embedUrl=${encodeURIComponent(site.url)}`)}
                    aria-label={`Open ${site.name} in integrated view`}
                    title="Open inside TOGETHR"
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8B5CF6]/20 text-[#C4B5FD] hover:bg-[#8B5CF6] hover:text-white transition"
                  >
                    <LayoutPanelTop className="h-4 w-4" />
                  </button>
                  <a
                    href={site.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${site.name} in a new tab`}
                    title="Open in new tab"
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06] text-[#A1A1AA] hover:text-white transition"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </Card>
            ))}
          </div>
        </section>
      </div>

      {/* Join Room Modal */}
      <Modal
        open={joinModalOpen}
        onClose={() => setJoinModalOpen(false)}
        title="Join a Watch Room"
        subtitle="Enter an invitation code shared by a friend"
      >
        <form onSubmit={handleJoinSubmit} className="space-y-4">
          <div>
            <label htmlFor="room-code-input" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              Room Code
            </label>
            <input
              id="room-code-input"
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="e.g. TGR-8A4C2F"
              className="w-full rounded-xl border border-white/10 bg-[#191F30] px-3.5 py-3 text-sm font-mono text-white placeholder-[#71717A] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setJoinModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Join Room</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
