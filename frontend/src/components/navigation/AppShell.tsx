import React, { useCallback, useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BellRing,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Grid,
  LogIn,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { TogethrLogo } from '@/components/common/TogethrLogo';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import { NetworkStatusBanner } from '@/components/common/NetworkStatusBanner';
import { PwaInstallBanner } from '@/components/common/PwaInstallBanner';
import { useAuth } from '@/context/AuthContext';
import { notificationService, type AppNotification } from '@/services/notificationService';
import { connectSocket } from '@/sockets/socketClient';
import { MOBILE_MORE_IDS, MOBILE_PRIMARY_IDS, NAV_ITEMS } from '@/utils/navigation';

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pushStatusMsg, setPushStatusMsg] = useState<string | null>(null);

  const location = useLocation();
  const navigate = useNavigate();
  const { user, accessToken, logout } = useAuth();

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await notificationService.list();
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      // Ignore if backend/MySQL offline
    }
  }, [user]);

  useEffect(() => {
    if (!user || !accessToken) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    loadNotifications();
    const socket = connectSocket(accessToken);
    const onNew = () => {
      loadNotifications();
    };
    socket.on('notification:new', onNew);
    return () => {
      socket.off('notification:new', onNew);
    };
  }, [user, accessToken, loadNotifications]);

  const userInitials = user
    ? user.displayName
        .split(/\s+/)
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'TG';

  const primaryMobileItems = NAV_ITEMS.filter((item) => MOBILE_PRIMARY_IDS.includes(item.id));
  const moreMobileItems = NAV_ITEMS.filter((item) => MOBILE_MORE_IDS.includes(item.id));
  const isMoreRouteActive = moreMobileItems.some((item) => item.path === location.pathname);

  const discoverItems = NAV_ITEMS.filter((i) => i.group === 'discover');
  const togetherItems = NAV_ITEMS.filter((i) => i.group === 'together');
  const accountItems = NAV_ITEMS.filter((i) => i.group === 'account');

  const handleQuickNavigate = (path: string) => {
    setMoreOpen(false);
    setSearchOpen(false);
    navigate(path);
  };

  return (
    <div className="min-h-screen bg-[#0B0D14] text-white flex flex-col md:flex-row">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:flex md:flex-col md:sticky md:top-0 md:h-screen shrink-0 border-r border-white/[0.06] bg-[#131725]/95 transition-all duration-200 z-30 ${
          sidebarCollapsed ? 'w-[78px]' : 'w-[248px]'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-4 border-b border-white/[0.06]">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center focus:outline-none"
            aria-label="Go to TOGETHR Home"
          >
            <TogethrLogo variant={sidebarCollapsed ? 'icon' : 'full'} size="md" />
          </button>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-white/[0.06] hover:text-white transition"
          >
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {/* Group: Discover */}
          <div>
            {!sidebarCollapsed && (
              <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                Discover
              </p>
            )}
            <nav className="space-y-1">
              {discoverItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-gradient-to-r from-[#8B5CF6]/20 to-[#6366F1]/10 text-white border border-[#8B5CF6]/30 shadow-[0_0_20px_rgba(139,92,246,0.12)]'
                          : 'text-[#A1A1AA] hover:bg-white/[0.05] hover:text-white border border-transparent'
                      }`
                    }
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Group: Together */}
          <div>
            {!sidebarCollapsed && (
              <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                Together
              </p>
            )}
            <nav className="space-y-1">
              {togetherItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      `group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-gradient-to-r from-[#8B5CF6]/20 to-[#6366F1]/10 text-white border border-[#8B5CF6]/30 shadow-[0_0_20px_rgba(139,92,246,0.12)]'
                          : 'text-[#A1A1AA] hover:bg-white/[0.05] hover:text-white border border-transparent'
                      }`
                    }
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon className="h-[18px] w-[18px] shrink-0" />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </div>
                    {!sidebarCollapsed && item.badge && (
                      <span className="rounded-full bg-[#8B5CF6]/20 px-2 py-0.5 text-[10px] font-semibold text-[#C4B5FD]">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Group: Account */}
          <div>
            {!sidebarCollapsed && (
              <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                You
              </p>
            )}
            <nav className="space-y-1">
              {accountItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-gradient-to-r from-[#8B5CF6]/20 to-[#6366F1]/10 text-white border border-[#8B5CF6]/30'
                          : 'text-[#A1A1AA] hover:bg-white/[0.05] hover:text-white border border-transparent'
                      }`
                    }
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Desktop Sidebar Footer: Authenticated User or Sign In */}
        <div className="p-3 border-t border-white/[0.06]">
          {user ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#191F30] px-3 py-2.5">
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="flex items-center gap-2.5 min-w-0 text-left"
              >
                <Avatar initials={userInitials} src={user.avatarUrl ?? undefined} size="sm" status="online" />
                {!sidebarCollapsed && (
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{user.displayName}</p>
                    <p className="text-[11px] text-[#A1A1AA] truncate">@{user.username}</p>
                  </div>
                )}
              </button>
              {!sidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => logout()}
                  className="text-[11px] font-medium text-[#A1A1AA] hover:text-white shrink-0"
                >
                  Log out
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/auth')}
              className="flex w-full items-center gap-3 rounded-xl bg-[#191F30] px-3 py-2.5 text-left text-xs font-medium text-[#A1A1AA] hover:bg-[#212940] hover:text-white transition"
            >
              <LogIn className="h-4 w-4 shrink-0 text-[#A78BFA]" />
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">Sign in / Register</p>
                  <p className="text-[11px] text-[#71717A] truncate">Any valid email supported</p>
                </div>
              )}
            </button>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Top Header (Mobile + Desktop) */}
        <header className="sticky top-0 z-20 glass-surface border-b border-white/[0.06]">
          <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
            {/* Mobile Brand Mark */}
            <div className="flex items-center gap-3 md:hidden">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="focus:outline-none"
                aria-label="TOGETHR Home"
              >
                <TogethrLogo variant="full" size="sm" />
              </button>
            </div>

            {/* Desktop Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden md:flex items-center gap-2.5 w-full max-w-md rounded-xl border border-white/[0.07] bg-[#191F30]/80 px-3.5 py-2 text-sm text-[#A1A1AA] hover:border-[#8B5CF6]/40 hover:text-white transition"
            >
              <Search className="h-4 w-4 shrink-0 text-[#71717A]" />
              <span className="truncate">Search websites, movies, videos, images, or friends...</span>
            </button>

            {/* Right Header Controls */}
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search TOGETHR"
                className="flex md:hidden h-10 w-10 items-center justify-center rounded-xl bg-white/[0.05] text-[#A1A1AA] hover:text-white transition"
              >
                <Search className="h-[18px] w-[18px]" />
              </button>

              <Button
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => navigate('/watch')}
                className="hidden sm:inline-flex"
              >
                Start Room
              </Button>

              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen(true);
                  loadNotifications();
                }}
                aria-label="Notifications"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.05] text-[#A1A1AA] hover:bg-white/[0.09] hover:text-white transition"
              >
                <Bell className="h-[18px] w-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#8B5CF6] ring-2 ring-[#131725]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => navigate('/profile')}
                aria-label="Open profile"
                className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
              >
                <Avatar
                  initials={userInitials}
                  src={user?.avatarUrl ?? undefined}
                  size="sm"
                  status={user ? 'online' : undefined}
                />
              </button>
            </div>
          </div>
        </header>

        <NetworkStatusBanner />

        {/* Main Scrollable Content */}
        <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 sm:py-7 pb-24 md:pb-10">
          <PwaInstallBanner />
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (5 clean items) */}
      <nav
        aria-label="Mobile primary navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 glass-surface border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center px-1.5">
          {primaryMobileItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.id}
                to={item.path}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-xl text-[11px] font-medium transition-colors ${
                    isActive ? 'text-white' : 'text-[#A1A1AA] hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="mobile-nav-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-x-2.5 top-1 h-7 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/35"
                      />
                    )}
                    <Icon
                      className={`relative z-10 h-5 w-5 ${isActive ? 'text-[#C4B5FD]' : ''}`}
                    />
                    <span className="relative z-10 leading-none">{item.shortLabel}</span>
                  </>
                )}
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`relative flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-xl text-[11px] font-medium transition-colors ${
              isMoreRouteActive || moreOpen ? 'text-white' : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            {isMoreRouteActive && (
              <span className="absolute inset-x-2.5 top-1 h-7 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/35" />
            )}
            <Grid
              className={`relative z-10 h-5 w-5 ${
                isMoreRouteActive || moreOpen ? 'text-[#C4B5FD]' : ''
              }`}
            />
            <span className="relative z-10 leading-none">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Drawer Sheet for Movies, Videos, Images, Calls, Profile */}
      <AnimatePresence>
        {moreOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex items-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMoreOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="relative z-10 w-full rounded-t-3xl border-t border-white/10 bg-[#131725] px-5 pt-3 pb-8 pb-safe"
            >
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-white">All Experiences</h2>
                  <p className="text-xs text-[#A1A1AA]">Jump into media, calls, or your profile</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Close menu"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06] text-[#A1A1AA]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {moreMobileItems.map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname === item.path;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleQuickNavigate(item.path)}
                      className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                        active
                          ? 'border-[#8B5CF6]/50 bg-[#8B5CF6]/15 text-white'
                          : 'border-white/[0.06] bg-[#191F30] text-white hover:border-white/15'
                      }`}
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8B5CF6]/15 text-[#C4B5FD]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{item.label}</p>
                        <p className="text-[11px] text-[#A1A1AA] line-clamp-1">{item.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center gap-2.5">
                <Button
                  fullWidth
                  leftIcon={<Sparkles className="h-4 w-4" />}
                  onClick={() => handleQuickNavigate('/watch')}
                >
                  Create Watch Room
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => handleQuickNavigate('/auth')}
                  leftIcon={<LogIn className="h-4 w-4" />}
                >
                  Account
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Global Quick Search Modal */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Search TOGETHR"
        subtitle="Jump to any experience or filter Phase 1 catalog"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#191F30] px-3.5 py-2.5">
            <Search className="h-4 w-4 text-[#A1A1AA]" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Try 'Movies', 'Videos', 'Explore', or 'Watch'..."
              className="w-full bg-transparent text-sm text-white placeholder-[#71717A] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto">
            {NAV_ITEMS.filter((item) =>
              `${item.label} ${item.description}`.toLowerCase().includes(searchQuery.toLowerCase()),
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleQuickNavigate(item.path)}
                  className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-[#191F30] p-3 text-left hover:border-[#8B5CF6]/40 transition"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#8B5CF6]/15 text-[#C4B5FD]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{item.label}</p>
                    <p className="text-xs text-[#A1A1AA] truncate">{item.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </Modal>

      {/* Notifications Modal */}
      <Modal
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        title="Notifications"
        subtitle={
          user
            ? `${unreadCount} unread notification(s)`
            : 'Sign in to receive real-time invites, friend alerts & Web Push'
        }
      >
        <div className="space-y-3">
          {user && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<BellRing className="h-3.5 w-3.5" />}
                onClick={async () => {
                  const res = await notificationService.enableWebPush();
                  setPushStatusMsg(
                    res.enabled
                      ? 'Web Push notifications enabled on this device.'
                      : res.reason || 'Unable to enable Web Push.',
                  );
                }}
              >
                Enable Push
              </Button>
              {unreadCount > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
                  onClick={async () => {
                    await notificationService.markAllRead();
                    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                    setUnreadCount(0);
                  }}
                >
                  Mark all read
                </Button>
              )}
            </div>
          )}

          {pushStatusMsg && (
            <div className="rounded-xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-3 py-2 text-xs text-[#C4B5FD]">
              {pushStatusMsg}
            </div>
          )}

          {!user ? (
            <div className="rounded-xl border border-white/[0.06] bg-[#191F30] p-3.5">
              <p className="text-xs text-[#A1A1AA]">
                Sign in to view room invitations, friend requests, and incoming call alerts.
              </p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="rounded-xl border border-white/[0.06] bg-[#191F30] p-4 text-center text-xs text-[#A1A1AA]">
              You&apos;re all caught up—no notifications yet.
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={async () => {
                    if (!n.isRead) {
                      await notificationService.markRead(n.id).catch(() => {});
                      setNotifications((prev) =>
                        prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item)),
                      );
                      setUnreadCount((c) => Math.max(0, c - 1));
                    }
                    const roomCode = n.payload?.roomCode;
                    if (typeof roomCode === 'string') {
                      setNotificationsOpen(false);
                      navigate(`/watch?code=${encodeURIComponent(roomCode)}`);
                    }
                  }}
                  className={`cursor-pointer rounded-xl border p-3 transition ${
                    n.isRead
                      ? 'border-white/[0.06] bg-[#191F30]/60'
                      : 'border-[#8B5CF6]/40 bg-[#8B5CF6]/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-white">{n.title}</p>
                    <span className="text-[10px] text-[#71717A]">
                      {new Date(n.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#A1A1AA]">{n.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
