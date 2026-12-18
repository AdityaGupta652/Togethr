import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, LogIn, PhoneCall, ShieldAlert, Users, Video } from 'lucide-react';
import { Avatar } from '@/components/common/Avatar';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Modal } from '@/components/common/Modal';
import { useAuth } from '@/context/AuthContext';
import { useCall } from '@/context/CallContext';
import { callService } from '@/services/callService';
import { socialService } from '@/services/socialService';
import type { CallRecord, FriendItem } from '@/types';

export const CallsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, initializing } = useAuth();
  const { startCall, callError, activeCall, setMinimized } = useCall();

  const [livekitConfigured, setLivekitConfigured] = useState<boolean | null>(null);
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [history, setHistory] = useState<CallRecord[]>([]);
  const [groupOpen, setGroupOpen] = useState(false);
  const [groupVideo, setGroupVideo] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    callService
      .getStatus()
      .then((res) => setLivekitConfigured(res.livekitConfigured))
      .catch(() => setLivekitConfigured(null));
  }, []);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      socialService.listFriends().catch(() => ({ friends: [] })),
      callService.listHistory().catch(() => ({ calls: [] })),
    ]).then(([fRes, hRes]) => {
      setFriends(fRes.friends);
      setHistory(hRes.calls);
    });
  }, [user, activeCall]);

  if (initializing) {
    return (
      <Card>
        <p className="text-sm text-[#A1A1AA]">Loading calls...</p>
      </Card>
    );
  }

  if (!user) {
    return (
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Badge tone="indigo" className="mb-2">
            LiveKit SFU Calling
          </Badge>
          <h1 className="text-xl font-extrabold text-white">Sign in to make voice &amp; video calls</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Connect 1:1 or in group calls with friends using LiveKit&apos;s SFU architecture.
          </p>
        </div>
        <Button leftIcon={<LogIn className="h-4 w-4" />} onClick={() => navigate('/auth')}>
          Sign In / Register
        </Button>
      </Card>
    );
  }

  const handleGroupCallSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) return;
    setGroupOpen(false);
    await startCall(groupVideo ? 'group_video' : 'group_audio', selectedIds);
    setSelectedIds([]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Badge tone="indigo" className="mb-2">
            LiveKit SFU WebRTC
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Voice &amp; Video Calls</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Start 1:1 or group calls. Camera and microphone permissions are requested only when you place or accept a call.
          </p>
        </div>
        <div className="flex gap-2">
          {activeCall && (
            <Button variant="secondary" onClick={() => setMinimized(false)}>
              Return to Active Call
            </Button>
          )}
          <Button leftIcon={<Users className="h-4 w-4" />} onClick={() => setGroupOpen(true)}>
            Start Group Call
          </Button>
        </div>
      </div>

      {livekitConfigured === false && (
        <Card className="border-[#F59E0B]/30 bg-[#F59E0B]/10">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-[#FBBF24] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-white">LiveKit Credentials Required</h2>
              <p className="mt-1 text-xs text-[#FDE68A] leading-relaxed">
                Configure <code className="font-mono">LIVEKIT_URL</code>,{' '}
                <code className="font-mono">LIVEKIT_API_KEY</code>, and{' '}
                <code className="font-mono">LIVEKIT_API_SECRET</code> in <code className="font-mono">backend/.env</code> to connect live WebRTC audio/video sessions.
              </p>
            </div>
          </div>
        </Card>
      )}

      {callError && (
        <div className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-3 text-xs text-[#FCA5A5]">
          {callError}
        </div>
      )}

      {/* Friends Quick Call */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-white">Call a Friend</h2>
        {friends.length === 0 ? (
          <Card>
            <p className="text-xs text-[#A1A1AA]">
              No friends added yet. Add friends in your Profile to start 1:1 or group calls.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {friends.map((friend) => (
              <Card key={friend.id} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    initials={friend.displayName.slice(0, 2).toUpperCase()}
                    size="md"
                    status={friend.isOnline ? 'online' : 'offline'}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{friend.displayName}</p>
                    <p className="text-xs text-[#A1A1AA] truncate">@{friend.username}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => startCall('direct_audio', [friend.id])}
                    aria-label={`Voice call ${friend.displayName}`}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06] text-white hover:bg-[#8B5CF6] transition"
                  >
                    <PhoneCall className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => startCall('direct_video', [friend.id])}
                    aria-label={`Video call ${friend.displayName}`}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8B5CF6]/20 text-[#C4B5FD] hover:bg-[#8B5CF6] hover:text-white transition"
                  >
                    <Video className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Recent Call History */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-white">Recent Calls</h2>
        {history.length === 0 ? (
          <Card>
            <p className="text-xs text-[#A1A1AA]">No call history recorded yet.</p>
          </Card>
        ) : (
          <div className="space-y-2.5">
            {history.map((item) => (
              <Card key={item.id} padding="sm" className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#6366F1]/20 text-[#A5B4FC]">
                    {item.callType.includes('video') ? (
                      <Video className="h-4 w-4" />
                    ) : (
                      <PhoneCall className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {item.participants
                        .filter((p) => p.userId !== user.id)
                        .map((p) => p.displayName)
                        .join(', ') || 'Watch Room Call'}
                    </p>
                    <p className="text-[11px] text-[#A1A1AA] flex items-center gap-1.5">
                      <Clock className="h-3 w-3" />
                      {new Date(item.startedAt).toLocaleString()}
                      {item.durationSec !== null ? ` • ${item.durationSec}s` : ''}
                    </p>
                  </div>
                </div>
                <Badge tone={item.status === 'ended' ? 'neutral' : 'accent'}>
                  {item.status}
                </Badge>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Group Call Modal */}
      <Modal
        open={groupOpen}
        onClose={() => setGroupOpen(false)}
        title="Start Group Call"
        subtitle="Powered by LiveKit SFU for multi-participant calls"
      >
        <form onSubmit={handleGroupCallSubmit} className="space-y-4">
          <div className="grid grid-cols-2 rounded-xl bg-[#0B0D14] p-1">
            <button
              type="button"
              onClick={() => setGroupVideo(true)}
              className={`rounded-lg py-2 text-xs font-semibold ${
                groupVideo ? 'bg-[#8B5CF6] text-white' : 'text-[#A1A1AA]'
              }`}
            >
              Group Video
            </button>
            <button
              type="button"
              onClick={() => setGroupVideo(false)}
              className={`rounded-lg py-2 text-xs font-semibold ${
                !groupVideo ? 'bg-[#8B5CF6] text-white' : 'text-[#A1A1AA]'
              }`}
            >
              Group Audio
            </button>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto">
            {friends.length === 0 ? (
              <p className="text-xs text-[#A1A1AA]">Add friends first to start a group call.</p>
            ) : (
              friends.map((f) => {
                const selected = selectedIds.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() =>
                      setSelectedIds((prev) =>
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
              })
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setGroupOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={selectedIds.length === 0}>
              Call Now
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
