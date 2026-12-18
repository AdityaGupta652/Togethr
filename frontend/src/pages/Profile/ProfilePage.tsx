import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  KeyRound,
  LogIn,
  LogOut,
  MessageCircle,
  MonitorSmartphone,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Avatar } from '@/components/common/Avatar';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/apiClient';
import { authService } from '@/services/authService';
import { socialService } from '@/services/socialService';
import { userService } from '@/services/userService';
import type {
  FriendItem,
  FriendRequestItem,
  PrivacyLevel,
  PublicUserSummary,
  SessionInfo,
} from '@/types';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, setUser, logout, initializing } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [privacyOnlineStatus, setPrivacyOnlineStatus] = useState<PrivacyLevel>('friends');
  const [privacyWatchHistory, setPrivacyWatchHistory] = useState<PrivacyLevel>('friends');
  const [privacyWatchlist, setPrivacyWatchlist] = useState<PrivacyLevel>('friends');
  const [allowFriendRequests, setAllowFriendRequests] = useState(true);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [sessions, setSessions] = useState<SessionInfo[]>([]);

  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [requests, setRequests] = useState<FriendRequestItem[]>([]);
  const [userQuery, setUserQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PublicUserSummary[]>([]);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadSocialData = useCallback(async () => {
    try {
      const [fRes, rRes] = await Promise.all([
        socialService.listFriends(),
        socialService.listFriendRequests(),
      ]);
      setFriends(fRes.friends);
      setRequests(rRes.requests);
    } catch {
      // Ignore when offline
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName);
    setUsername(user.username);
    setBio(user.bio ?? '');
    setPrivacyOnlineStatus(user.privacyOnlineStatus);
    setPrivacyWatchHistory(user.privacyWatchHistory);
    setPrivacyWatchlist(user.privacyWatchlist);
    setAllowFriendRequests(user.allowFriendRequests);

    userService
      .listSessions()
      .then((res) => setSessions(res.sessions))
      .catch(() => {});

    loadSocialData();
  }, [user, loadSocialData]);

  useEffect(() => {
    if (!user || userQuery.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      socialService
        .searchUsers(userQuery.trim())
        .then((res) => setSearchResults(res.users))
        .catch(() => setSearchResults([]));
    }, 220);
    return () => clearTimeout(timer);
  }, [user, userQuery]);

  if (initializing) {
    return (
      <Card>
        <p className="text-sm text-[#A1A1AA]">Restoring your session...</p>
      </Card>
    );
  }

  if (!user) {
    return (
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <Avatar initials="TG" size="xl" />
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white">Sign in to TOGETHR</h1>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Register with any valid email to connect with friends, manage privacy controls, and sync sessions.
            </p>
          </div>
        </div>
        <Button leftIcon={<LogIn className="h-4 w-4" />} onClick={() => navigate('/auth')}>
          Sign In / Register
        </Button>
      </Card>
    );
  }

  const initials = user.displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const res = await userService.updateProfile({
        displayName: displayName.trim(),
        username: username.trim(),
        bio: bio.trim() || null,
      });
      setUser(res.user);
      setFeedback('Profile updated.');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePrivacy = async () => {
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const res = await userService.updatePrivacy({
        privacyOnlineStatus,
        privacyWatchHistory,
        privacyWatchlist,
        allowFriendRequests,
      });
      setUser(res.user);
      setFeedback('Privacy settings saved.');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to save privacy settings');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await userService.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setFeedback('Password changed and other sessions revoked.');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to change password');
    } finally {
      setSaving(false);
    }
  };

  const handleSendFriendRequest = async (targetId: string) => {
    setFeedback(null);
    setErrorMsg(null);
    try {
      await socialService.sendFriendRequest(targetId);
      setFeedback('Friend request sent.');
      await loadSocialData();
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to send request');
    }
  };

  const handleRespondRequest = async (
    requestId: string,
    action: 'accept' | 'reject' | 'cancel',
  ) => {
    try {
      await socialService.respondFriendRequest(requestId, action);
      await loadSocialData();
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to update friend request');
    }
  };

  const handleRemoveFriend = async (friendId: string) => {
    try {
      await socialService.removeFriend(friendId);
      setFriends((prev) => prev.filter((f) => f.id !== friendId));
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to remove friend');
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await userService.revokeSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to revoke session');
    }
  };

  return (
    <div className="space-y-6">
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <Avatar initials={initials} src={user.avatarUrl ?? undefined} size="xl" status="online" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-white">{user.displayName}</h1>
              <Badge tone={user.isEmailVerified ? 'success' : 'accent'}>
                {user.isEmailVerified ? 'Verified Email' : 'Unverified Email'}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              @{user.username} • {user.email}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!user.isEmailVerified && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<UserCheck className="h-4 w-4" />}
              onClick={async () => {
                await authService.resendVerification(user.email);
                setFeedback('Verification link issued.');
              }}
            >
              Resend Verification
            </Button>
          )}
          <Button variant="danger" size="sm" leftIcon={<LogOut className="h-4 w-4" />} onClick={logout}>
            Sign Out
          </Button>
        </div>
      </Card>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/10 px-4 py-3 text-xs text-[#86EFAC]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-3 text-xs text-[#FCA5A5]">
          {errorMsg}
        </div>
      )}

      {/* Friends & Discovery Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#A78BFA]" />
              <h2 className="text-base font-bold text-white">Find Friends</h2>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#131725] px-3 py-2.5">
            <Search className="h-4 w-4 text-[#71717A]" />
            <input
              type="text"
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              placeholder="Search by username or display name..."
              className="w-full bg-transparent text-sm text-white placeholder-[#71717A] focus:outline-none"
            />
          </div>
          {searchResults.length > 0 && (
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {searchResults.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#131725] px-3 py-2"
                >
                  <div>
                    <p className="text-xs font-semibold text-white">{u.displayName}</p>
                    <p className="text-[11px] text-[#A1A1AA]">@{u.username}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!u.allowFriendRequests}
                    leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                    onClick={() => handleSendFriendRequest(u.id)}
                  >
                    Add
                  </Button>
                </div>
              ))}
            </div>
          )}

          {requests.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/[0.06]">
              <p className="text-xs font-semibold text-[#A1A1AA]">Pending Requests</p>
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#131725] px-3 py-2"
                >
                  <div>
                    <p className="text-xs font-semibold text-white">
                      {req.otherUser.displayName} (@{req.otherUser.username})
                    </p>
                    <p className="text-[11px] text-[#71717A]">
                      {req.direction === 'incoming' ? 'Incoming request' : 'Sent request'}
                    </p>
                  </div>
                  {req.direction === 'incoming' ? (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleRespondRequest(req.id, 'accept')}
                        aria-label="Accept request"
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#22C55E]/20 text-[#4ADE80]"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespondRequest(req.id, 'reject')}
                        aria-label="Reject request"
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EF4444]/15 text-[#FCA5A5]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRespondRequest(req.id, 'cancel')}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Friends ({friends.length})</h2>
          </div>
          {friends.length === 0 ? (
            <p className="text-xs text-[#A1A1AA]">
              No friends yet. Search by username to connect and start encrypted chats or watch rooms.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {friends.map((friend) => (
                <div
                  key={friend.id}
                  className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#131725] px-3 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      initials={friend.displayName.slice(0, 2).toUpperCase()}
                      size="sm"
                      status={friend.isOnline ? 'online' : 'offline'}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">
                        {friend.displayName}
                      </p>
                      <p className="text-[11px] text-[#71717A] truncate">
                        @{friend.username} • {friend.isOnline ? 'Online' : 'Offline'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => navigate('/chats')}
                      aria-label="Message friend"
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#8B5CF6]/20 text-[#C4B5FD]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveFriend(friend.id)}
                      aria-label="Remove friend"
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EF4444]/15 text-[#FCA5A5]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Profile, Privacy, Password & Sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h2 className="text-base font-bold text-white mb-4">Profile Details</h2>
          <form onSubmit={handleSaveProfile} className="space-y-3.5">
            <label className="block">
              <span className="text-xs text-[#A1A1AA]">Display Name</span>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#131725] px-3 py-2.5 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#A1A1AA]">Username</span>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#131725] px-3 py-2.5 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#A1A1AA]">Bio</span>
              <textarea
                rows={3}
                maxLength={280}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share what you love watching..."
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#131725] px-3 py-2.5 text-sm text-white placeholder-[#71717A] focus:border-[#8B5CF6] focus:outline-none"
              />
            </label>
            <Button type="submit" loading={saving}>
              Save Profile
            </Button>
          </form>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#A78BFA]" />
            <h2 className="text-base font-bold text-white">Privacy Settings</h2>
          </div>

          <div className="space-y-3 text-sm">
            {(
              [
                {
                  label: 'Who can see your online status',
                  value: privacyOnlineStatus,
                  setter: setPrivacyOnlineStatus,
                },
                {
                  label: 'Who can see your watch history',
                  value: privacyWatchHistory,
                  setter: setPrivacyWatchHistory,
                },
                {
                  label: 'Who can see your watchlist',
                  value: privacyWatchlist,
                  setter: setPrivacyWatchlist,
                },
              ] as const
            ).map((item) => (
              <label key={item.label} className="flex items-center justify-between gap-3">
                <span className="text-xs text-[#D4D4D8]">{item.label}</span>
                <select
                  value={item.value}
                  onChange={(e) => item.setter(e.target.value as PrivacyLevel)}
                  className="rounded-xl border border-white/10 bg-[#131725] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
                >
                  <option value="everyone">Everyone</option>
                  <option value="friends">Friends only</option>
                  <option value="nobody">Only me</option>
                </select>
              </label>
            ))}

            <label className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-[#D4D4D8]">Allow incoming friend requests</span>
              <input
                type="checkbox"
                checked={allowFriendRequests}
                onChange={(e) => setAllowFriendRequests(e.target.checked)}
                className="h-4 w-4 accent-[#8B5CF6]"
              />
            </label>
          </div>

          <Button variant="secondary" onClick={handleSavePrivacy} loading={saving}>
            Save Privacy
          </Button>
        </Card>

        <Card>
          <div className="flex items-center gap-2 mb-4">
            <KeyRound className="h-4 w-4 text-[#A78BFA]" />
            <h2 className="text-base font-bold text-white">Change Password</h2>
          </div>
          <form onSubmit={handleChangePassword} className="space-y-3">
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              className="w-full rounded-xl border border-white/10 bg-[#131725] px-3 py-2.5 text-sm text-white placeholder-[#71717A] focus:border-[#8B5CF6] focus:outline-none"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (8+ characters)"
              className="w-full rounded-xl border border-white/10 bg-[#131725] px-3 py-2.5 text-sm text-white placeholder-[#71717A] focus:border-[#8B5CF6] focus:outline-none"
            />
            <Button type="submit" variant="secondary" loading={saving}>
              Update Password
            </Button>
          </form>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <MonitorSmartphone className="h-4 w-4 text-[#A78BFA]" />
            <h2 className="text-base font-bold text-white">Active Sessions</h2>
          </div>
          {sessions.length === 0 ? (
            <p className="text-xs text-[#A1A1AA]">No active sessions returned.</p>
          ) : (
            <div className="space-y-2">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#131725] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {s.deviceLabel || 'Web Session'} {s.isCurrent ? '(Current)' : ''}
                    </p>
                    <p className="text-[11px] text-[#71717A] truncate">
                      Last active: {new Date(s.lastUsedAt).toLocaleString()}
                    </p>
                  </div>
                  {!s.isCurrent && (
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(s.id)}
                      aria-label="Revoke session"
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EF4444]/15 text-[#FCA5A5] hover:bg-[#EF4444]/25"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
