import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCheck,
  Clock,
  Film,
  Image as ImageIcon,
  Link2,
  Lock,
  LogIn,
  MessageCircle,
  Paperclip,
  Plus,
  Send,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { Avatar } from '@/components/common/Avatar';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { useAuth } from '@/context/AuthContext';
import {
  decryptAttachmentBytes,
  decryptFromSender,
  encryptAttachmentBytes,
  encryptForRecipients,
  ensureLocalDeviceIdentity,
  type E2eeHeader,
  type PublicKeyBundle,
} from '@/crypto/e2ee';
import { socialService } from '@/services/socialService';
import { connectSocket } from '@/sockets/socketClient';
import type {
  ConversationItem,
  FriendItem,
  MessageItem,
  SharedMediaItem,
} from '@/types';

interface DecryptedPayload {
  text: string;
  fileKeyBase64?: string;
  fileIvBase64?: string;
  originalName?: string;
  originalMimeType?: string;
}

const QUICK_EMOJIS = ['👍', '❤️', '😂', '🔥'];

export const ChatsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, accessToken, initializing } = useAuth();

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [mobileShowThread, setMobileShowThread] = useState(false);

  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [decryptedMap, setDecryptedMap] = useState<Record<string, DecryptedPayload>>({});
  const [decryptedUrls, setDecryptedUrls] = useState<Record<string, string>>({});

  const [participantBundles, setParticipantBundles] = useState<PublicKeyBundle[]>([]);
  const [mediaTab, setMediaTab] = useState<'messages' | 'images' | 'videos' | 'links'>('messages');
  const [sharedItems, setSharedItems] = useState<SharedMediaItem[]>([]);

  const [composerText, setComposerText] = useState('');
  const [typingUsers, setTypingUsers] = useState<Record<string, boolean>>({});
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatType, setNewChatType] = useState<'direct' | 'group'>('direct');
  const [newGroupTitle, setNewGroupTitle] = useState('');
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>([]);
  const [disappearingTtl, setDisappearingTtl] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === selectedConvId) ?? null,
    [conversations, selectedConvId],
  );

  const allParticipantsHaveE2ee = useMemo(() => {
    if (!activeConv) return false;
    const bundleIds = new Set(participantBundles.map((b) => b.userId));
    return activeConv.participants.every((p) => bundleIds.has(p.userId));
  }, [activeConv, participantBundles]);

  // Register device E2EE key bundle & load conversations/friends
  useEffect(() => {
    if (!user || !accessToken) return;
    let active = true;

    (async () => {
      try {
        const { publicBundlePayload } = await ensureLocalDeviceIdentity(user.id);
        await socialService.registerKeyBundle(publicBundlePayload);
        const [convRes, friendRes] = await Promise.all([
          socialService.listConversations(),
          socialService.listFriends(),
        ]);
        if (!active) return;
        setConversations(convRes.conversations);
        setFriends(friendRes.friends);
        if (convRes.conversations.length > 0 && !selectedConvId) {
          setSelectedConvId(convRes.conversations[0].id);
        }
      } catch (err) {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load conversations');
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [user, accessToken, selectedConvId]);

  const decryptMessageList = useCallback(
    async (convId: string, list: MessageItem[]) => {
      if (!user) return;
      const nextMap: Record<string, DecryptedPayload> = {};
      for (const msg of list) {
        if (!msg.isE2ee || !msg.encryptionHeader) {
          nextMap[msg.id] = { text: msg.ciphertext };
          continue;
        }
        try {
          const plainJson = await decryptFromSender(
            user.id,
            msg.ciphertext,
            msg.encryptionHeader as unknown as E2eeHeader,
            convId,
          );
          nextMap[msg.id] = JSON.parse(plainJson) as DecryptedPayload;
        } catch {
          nextMap[msg.id] = {
            text: '[Encrypted message — key unavailable on this device]',
          };
        }
      }
      setDecryptedMap((prev) => ({ ...prev, ...nextMap }));
    },
    [user],
  );

  // Load selected conversation messages & E2EE bundles
  useEffect(() => {
    if (!user || !selectedConvId) return;
    let active = true;

    (async () => {
      try {
        const [msgRes, keyRes] = await Promise.all([
          socialService.listMessages(selectedConvId),
          socialService.getConversationKeyBundles(selectedConvId),
        ]);
        if (!active) return;
        setMessages(msgRes.messages);
        setParticipantBundles(keyRes.bundles);
        await decryptMessageList(selectedConvId, msgRes.messages);
        setConversations((prev) =>
          prev.map((c) => (c.id === selectedConvId ? { ...c, unreadCount: 0 } : c)),
        );
      } catch (err) {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load conversation');
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [user, selectedConvId, decryptMessageList]);

  // Load Shared Media Tab items
  useEffect(() => {
    if (!selectedConvId || mediaTab === 'messages') return;
    const type = mediaTab === 'images' ? 'image' : mediaTab === 'videos' ? 'video' : 'link';
    socialService
      .listSharedMedia(selectedConvId, type)
      .then((res) => setSharedItems(res.items))
      .catch(() => setSharedItems([]));
  }, [selectedConvId, mediaTab]);

  // Socket.IO Real-time Subscriptions
  useEffect(() => {
    if (!user || !accessToken) return;
    const socket = connectSocket(accessToken);

    if (selectedConvId) {
      socket.emit('chat:join', selectedConvId);
    }

    const onMessage = async (msg: MessageItem) => {
      if (msg.conversationId === selectedConvId) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        await decryptMessageList(msg.conversationId, [msg]);
        socket.emit('chat:read', { conversationId: msg.conversationId });
      } else {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === msg.conversationId ? { ...c, unreadCount: c.unreadCount + 1 } : c,
          ),
        );
      }
    };

    const onTyping = (payload: { conversationId: string; userId: string; isTyping: boolean }) => {
      if (payload.conversationId !== selectedConvId || payload.userId === user.id) return;
      setTypingUsers((prev) => ({ ...prev, [payload.userId]: payload.isTyping }));
    };

    const onDeleted = (payload: { conversationId: string; messageId: string }) => {
      if (payload.conversationId !== selectedConvId) return;
      setMessages((prev) => prev.filter((m) => m.id !== payload.messageId));
    };

    const onReaction = (payload: {
      conversationId: string;
      messageId: string;
      userId: string;
      emoji: string;
      added: boolean;
    }) => {
      if (payload.conversationId !== selectedConvId) return;
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== payload.messageId) return m;
          const next = [...m.reactions];
          const idx = next.findIndex((r) => r.emoji === payload.emoji);
          if (payload.added) {
            if (idx === -1) next.push({ emoji: payload.emoji, userIds: [payload.userId] });
            else if (!next[idx].userIds.includes(payload.userId)) {
              next[idx] = { ...next[idx], userIds: [...next[idx].userIds, payload.userId] };
            }
          } else if (idx !== -1) {
            const filtered = next[idx].userIds.filter((id) => id !== payload.userId);
            if (filtered.length === 0) next.splice(idx, 1);
            else next[idx] = { ...next[idx], userIds: filtered };
          }
          return { ...m, reactions: next };
        }),
      );
    };

    socket.on('chat:message', onMessage);
    socket.on('chat:typing', onTyping);
    socket.on('chat:deleted', onDeleted);
    socket.on('chat:reaction', onReaction);

    return () => {
      if (selectedConvId) socket.emit('chat:leave', selectedConvId);
      socket.off('chat:message', onMessage);
      socket.off('chat:typing', onTyping);
      socket.off('chat:deleted', onDeleted);
      socket.off('chat:reaction', onReaction);
    };
  }, [user, accessToken, selectedConvId, decryptMessageList]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleTypingChange = (val: string) => {
    setComposerText(val);
    if (!selectedConvId || !accessToken) return;
    const socket = connectSocket(accessToken);
    socket.emit('chat:typing', { conversationId: selectedConvId, isTyping: true });
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      socket.emit('chat:typing', { conversationId: selectedConvId, isTyping: false });
    }, 1200);
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConvId || !composerText.trim() || !user) return;
    setSending(true);
    setErrorMsg(null);
    const text = composerText.trim();
    const urlMatch = text.match(/https?:\/\/[^\s]+/i);

    try {
      const payloadJson = JSON.stringify({ text });
      let ciphertext = text;
      let encryptionHeader: Record<string, unknown> | null = null;
      let isE2ee = false;

      if (allParticipantsHaveE2ee && participantBundles.length > 0) {
        const enc = await encryptForRecipients(payloadJson, participantBundles, selectedConvId);
        ciphertext = enc.ciphertext;
        encryptionHeader = enc.encryptionHeader as unknown as Record<string, unknown>;
        isE2ee = true;
      }

      const res = await socialService.sendMessage(selectedConvId, {
        messageType: urlMatch ? 'link' : 'text',
        ciphertext,
        encryptionHeader,
        isE2ee,
        sharedLinkUrl: urlMatch ? urlMatch[0] : null,
      });

      setComposerText('');
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message],
      );
      setDecryptedMap((prev) => ({ ...prev, [res.message.id]: { text } }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send message');
    } finally {
      setSending(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedConvId || !accessToken || !user) return;

    const mediaKind = file.type.startsWith('video/') ? 'video' : 'image';
    setSending(true);
    setErrorMsg(null);

    try {
      const buffer = await file.arrayBuffer();
      const form = new FormData();
      form.append('mediaKind', mediaKind);
      form.append('originalMimeType', file.type || 'application/octet-stream');

      if (allParticipantsHaveE2ee && participantBundles.length > 0) {
        const { encryptedBlob, fileKeyBase64, fileIvBase64 } = await encryptAttachmentBytes(buffer);
        const payload: DecryptedPayload = {
          text: file.name,
          fileKeyBase64,
          fileIvBase64,
          originalName: file.name,
          originalMimeType: file.type,
        };
        const enc = await encryptForRecipients(
          JSON.stringify(payload),
          participantBundles,
          selectedConvId,
        );
        form.append('file', encryptedBlob, `${file.name}.enc`);
        form.append('ciphertext', enc.ciphertext);
        form.append('encryptionHeader', JSON.stringify(enc.encryptionHeader));
        form.append('isE2ee', 'true');
      } else {
        form.append('file', file, file.name);
        form.append('ciphertext', file.name);
        form.append('isE2ee', 'false');
      }

      const res = await socialService.sendEncryptedMediaMessage(selectedConvId, accessToken, form);
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message],
      );
      await decryptMessageList(selectedConvId, [res.message]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send media attachment');
    } finally {
      setSending(false);
    }
  };

  const handleLoadAttachmentPreview = async (msg: MessageItem) => {
    const att = msg.attachments[0];
    if (!att || decryptedUrls[att.id]) return;
    try {
      const { url } = await socialService.getSignedAttachmentUrl(att.id);
      const res = await fetch(url, { credentials: 'include' });
      const buf = await res.arrayBuffer();
      const meta = decryptedMap[msg.id];
      if (msg.isE2ee && meta?.fileKeyBase64 && meta?.fileIvBase64) {
        const objectUrl = await decryptAttachmentBytes(
          buf,
          meta.fileKeyBase64,
          meta.fileIvBase64,
          meta.originalMimeType || att.mimeType,
        );
        setDecryptedUrls((prev) => ({ ...prev, [att.id]: objectUrl }));
      } else {
        const blobUrl = URL.createObjectURL(new Blob([buf], { type: att.mimeType }));
        setDecryptedUrls((prev) => ({ ...prev, [att.id]: blobUrl }));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to decrypt attachment');
    }
  };

  const handleCreateConversation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFriendIds.length === 0) return;
    try {
      const res = await socialService.createConversation({
        type: newChatType,
        title: newChatType === 'group' ? newGroupTitle.trim() || 'Group Chat' : undefined,
        participantIds: selectedFriendIds,
        disappearingTtlSec: disappearingTtl ? Number(disappearingTtl) : null,
      });
      setConversations((prev) =>
        prev.some((c) => c.id === res.conversation.id)
          ? prev
          : [res.conversation, ...prev],
      );
      setSelectedConvId(res.conversation.id);
      setMobileShowThread(true);
      setNewChatOpen(false);
      setSelectedFriendIds([]);
      setNewGroupTitle('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create conversation');
    }
  };

  if (initializing) {
    return (
      <Card>
        <p className="text-sm text-[#A1A1AA]">Loading encrypted chats...</p>
      </Card>
    );
  }

  if (!user) {
    return (
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Badge tone="success" dot className="mb-2">
            End-to-End Encrypted Messaging
          </Badge>
          <h1 className="text-xl font-extrabold text-white">Sign in to message friends</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Generate your on-device E2EE keys and exchange encrypted messages, images, videos, and links in real time.
          </p>
        </div>
        <Button leftIcon={<LogIn className="h-4 w-4" />} onClick={() => navigate('/auth')}>
          Sign In / Register
        </Button>
      </Card>
    );
  }

  const getConversationTitle = (conv: ConversationItem) => {
    if (conv.type === 'group') return conv.title || 'Group Conversation';
    const other = conv.participants.find((p) => p.userId !== user.id);
    return other?.displayName || other?.username || 'Direct Message';
  };

  const activeTypingCount = Object.values(typingUsers).filter(Boolean).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Chats &amp; Media</h1>
          <p className="text-xs text-[#A1A1AA]">
            Transport: HTTPS/WSS • E2EE: ECDH P-256 + HKDF-SHA256 + AES-256-GCM
          </p>
        </div>
        <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setNewChatOpen(true)}>
          New Chat
        </Button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-2.5 text-xs text-[#FCA5A5]">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Conversation List */}
        <Card
          padding="sm"
          className={`lg:col-span-4 space-y-2 ${mobileShowThread ? 'hidden lg:block' : 'block'}`}
        >
          <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wider text-[#71717A]">
            Conversations ({conversations.length})
          </p>
          {conversations.length === 0 ? (
            <div className="p-4 text-center text-xs text-[#A1A1AA]">
              No conversations yet. Add friends in your Profile and tap <strong>New Chat</strong>.
            </div>
          ) : (
            conversations.map((conv) => {
              const title = getConversationTitle(conv);
              const initials = title.slice(0, 2).toUpperCase();
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => {
                    setSelectedConvId(conv.id);
                    setMobileShowThread(true);
                  }}
                  className={`w-full flex items-center justify-between gap-3 rounded-xl p-2.5 text-left transition ${
                    selectedConvId === conv.id
                      ? 'bg-[#8B5CF6]/15 border border-[#8B5CF6]/40'
                      : 'hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar initials={initials} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{title}</p>
                      <p className="text-[11px] text-[#A1A1AA] truncate">
                        {conv.type === 'group'
                          ? `${conv.participants.length} members`
                          : 'Direct message'}
                      </p>
                    </div>
                  </div>
                  {conv.unreadCount > 0 && (
                    <span className="rounded-full bg-[#8B5CF6] px-2 py-0.5 text-[10px] font-bold text-white">
                      {conv.unreadCount}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </Card>

        {/* Active Conversation Thread */}
        <Card
          padding="none"
          className={`lg:col-span-8 overflow-hidden flex flex-col min-h-[460px] ${
            !mobileShowThread && selectedConvId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {!activeConv ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <EmptyState
                icon={<MessageCircle className="h-6 w-6" />}
                title="Select or start a conversation"
                description="Choose a friend or group to send E2EE messages, encrypted images/videos, and links."
                actionLabel="Start New Chat"
                onAction={() => setNewChatOpen(true)}
              />
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-[#131725] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setMobileShowThread(false)}
                    className="lg:hidden flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] text-white"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-white">
                        {getConversationTitle(activeConv)}
                      </p>
                      {allParticipantsHaveE2ee ? (
                        <Badge tone="success">
                          <Lock className="h-3 w-3" /> E2EE
                        </Badge>
                      ) : (
                        <Badge tone="neutral">
                          <ShieldAlert className="h-3 w-3" /> Transport Only
                        </Badge>
                      )}
                    </div>
                    {activeConv.disappearingTtlSec && (
                      <p className="text-[11px] text-[#A78BFA] flex items-center gap-1 mt-0.5">
                        <Clock className="h-3 w-3" /> Disappearing messages:{' '}
                        {activeConv.disappearingTtlSec}s
                      </p>
                    )}
                  </div>
                </div>

                {/* Conversation Media Tabs */}
                <div className="flex items-center gap-1 rounded-xl bg-[#0B0D14] p-1">
                  {(
                    [
                      { id: 'messages', label: 'Chat', icon: MessageCircle },
                      { id: 'images', label: 'Images', icon: ImageIcon },
                      { id: 'videos', label: 'Videos', icon: Film },
                      { id: 'links', label: 'Links', icon: Link2 },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setMediaTab(tab.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                          mediaTab === tab.id
                            ? 'bg-[#8B5CF6] text-white'
                            : 'text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Body */}
              {mediaTab === 'messages' ? (
                <>
                  <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[55vh]">
                    {messages.map((msg) => {
                      const isMine = msg.senderId === user.id;
                      const dec = decryptedMap[msg.id];
                      const att = msg.attachments[0];
                      const previewUrl = att ? decryptedUrls[att.id] : undefined;

                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-3.5 py-2.5 text-sm ${
                              isMine
                                ? 'bg-gradient-to-br from-[#8B5CF6] to-[#6366F1] text-white'
                                : 'bg-[#131725] border border-white/[0.06] text-white'
                            }`}
                          >
                            {!isMine && (
                              <p className="text-[11px] font-semibold text-[#C4B5FD] mb-0.5">
                                {msg.senderDisplayName}
                              </p>
                            )}

                            {att && (
                              <div className="mb-2">
                                {previewUrl ? (
                                  att.mediaKind === 'image' ? (
                                    <img
                                      src={previewUrl}
                                      alt={dec?.text || 'Attachment'}
                                      className="max-h-56 rounded-xl object-cover"
                                    />
                                  ) : (
                                    <video
                                      src={previewUrl}
                                      controls
                                      className="max-h-56 rounded-xl"
                                    />
                                  )
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => handleLoadAttachmentPreview(msg)}
                                  >
                                    {msg.isE2ee ? 'Decrypt & View' : 'Load'}{' '}
                                    {att.mediaKind}
                                  </Button>
                                )}
                              </div>
                            )}

                            <p className="whitespace-pre-wrap break-words">
                              {dec ? dec.text : 'Decrypting...'}
                            </p>

                            {msg.sharedLinkUrl && (
                              <a
                                href={msg.sharedLinkUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex items-center gap-1 text-xs underline opacity-90"
                              >
                                <Link2 className="h-3 w-3" /> {msg.sharedLinkUrl}
                              </a>
                            )}

                            <div className="mt-1.5 flex items-center justify-between gap-3 text-[10px] opacity-75">
                              <span>
                                {new Date(msg.createdAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {msg.isE2ee && <Lock className="h-2.5 w-2.5" />}
                                {isMine && <CheckCheck className="h-3 w-3" />}
                              </div>
                            </div>
                          </div>

                          {/* Reactions & Delete */}
                          <div className="mt-1 flex items-center gap-1 flex-wrap">
                            {msg.reactions.map((r) => (
                              <button
                                key={r.emoji}
                                type="button"
                                onClick={() => socialService.toggleReaction(msg.id, r.emoji)}
                                className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] text-white hover:bg-white/15"
                              >
                                {r.emoji} {r.userIds.length}
                              </button>
                            ))}
                            {QUICK_EMOJIS.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => socialService.toggleReaction(msg.id, emoji)}
                                className="rounded-full px-1.5 py-0.5 text-[11px] opacity-40 hover:opacity-100 transition"
                              >
                                {emoji}
                              </button>
                            ))}
                            {isMine && (
                              <button
                                type="button"
                                onClick={() => socialService.deleteMessage(msg.id)}
                                aria-label="Delete message"
                                className="ml-1 text-[#A1A1AA] hover:text-[#EF4444]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {activeTypingCount > 0 && (
                      <p className="text-xs italic text-[#A78BFA]">Someone is typing...</p>
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Composer */}
                  <form
                    onSubmit={handleSendText}
                    className="border-t border-white/[0.06] bg-[#131725] p-3 flex items-center gap-2"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,video/*"
                      onChange={handleFileSelected}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      aria-label="Attach encrypted image or video"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-[#A1A1AA] hover:text-white transition"
                    >
                      <Paperclip className="h-4 w-4" />
                    </button>
                    <input
                      type="text"
                      value={composerText}
                      onChange={(e) => handleTypingChange(e.target.value)}
                      placeholder={
                        allParticipantsHaveE2ee
                          ? 'Write an end-to-end encrypted message...'
                          : 'Write a message...'
                      }
                      className="flex-1 rounded-xl border border-white/10 bg-[#0B0D14] px-3.5 py-2.5 text-sm text-white placeholder-[#71717A] focus:border-[#8B5CF6] focus:outline-none"
                    />
                    <Button type="submit" size="sm" loading={sending} aria-label="Send message">
                      <Send className="h-4 w-4" />
                    </Button>
                  </form>
                </>
              ) : (
                <div className="p-4 space-y-2.5">
                  {sharedItems.length === 0 ? (
                    <p className="text-xs text-[#A1A1AA] py-8 text-center">
                      No shared {mediaTab} in this conversation yet.
                    </p>
                  ) : (
                    sharedItems.map((item) => (
                      <div
                        key={item.attachmentId || item.messageId}
                        className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#131725] px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          {item.url ? (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#C4B5FD] underline truncate block"
                            >
                              {item.url}
                            </a>
                          ) : (
                            <span className="text-white">
                              {item.mediaKind?.toUpperCase()} ({item.mimeType}) •{' '}
                              {Math.round((item.byteSize ?? 0) / 1024)} KB
                            </span>
                          )}
                          <p className="text-[11px] text-[#71717A]">
                            {new Date(item.createdAt).toLocaleString()}
                          </p>
                        </div>
                        {item.isE2ee && (
                          <Badge tone="success">
                            <Lock className="h-3 w-3" /> E2EE
                          </Badge>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </Card>
      </div>

      {/* Create Conversation Modal */}
      <Modal
        open={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        title="Start Conversation"
        subtitle="Select friends for a 1:1 or group E2EE chat"
      >
        <form onSubmit={handleCreateConversation} className="space-y-4">
          <div className="grid grid-cols-2 rounded-xl bg-[#0B0D14] p-1">
            <button
              type="button"
              onClick={() => {
                setNewChatType('direct');
                setSelectedFriendIds((ids) => ids.slice(0, 1));
              }}
              className={`rounded-lg py-2 text-xs font-semibold ${
                newChatType === 'direct' ? 'bg-[#8B5CF6] text-white' : 'text-[#A1A1AA]'
              }`}
            >
              1:1 Direct
            </button>
            <button
              type="button"
              onClick={() => setNewChatType('group')}
              className={`rounded-lg py-2 text-xs font-semibold ${
                newChatType === 'group' ? 'bg-[#8B5CF6] text-white' : 'text-[#A1A1AA]'
              }`}
            >
              Group Chat
            </button>
          </div>

          {newChatType === 'group' && (
            <input
              type="text"
              value={newGroupTitle}
              onChange={(e) => setNewGroupTitle(e.target.value)}
              placeholder="Group name (e.g., Movie Night Squad)"
              className="w-full rounded-xl border border-white/10 bg-[#191F30] px-3 py-2.5 text-sm text-white placeholder-[#71717A] focus:outline-none"
            />
          )}

          <div className="space-y-2 max-h-48 overflow-y-auto">
            {friends.length === 0 ? (
              <p className="text-xs text-[#A1A1AA]">
                No friends added yet. Search and add friends from the Profile page!
              </p>
            ) : (
              friends.map((f) => {
                const selected = selectedFriendIds.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      if (newChatType === 'direct') {
                        setSelectedFriendIds([f.id]);
                      } else {
                        setSelectedFriendIds((prev) =>
                          prev.includes(f.id) ? prev.filter((id) => id !== f.id) : [...prev, f.id],
                        );
                      }
                    }}
                    className={`w-full flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs ${
                      selected
                        ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-white'
                        : 'border-white/[0.06] bg-[#191F30] text-[#D4D4D8]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Users className="h-3.5 w-3.5 text-[#A78BFA]" />
                      {f.displayName} (@{f.username})
                    </span>
                    {selected && <Badge tone="accent">Selected</Badge>}
                  </button>
                );
              })
            )}
          </div>

          <label className="block">
            <span className="text-xs text-[#A1A1AA]">Optional Disappearing Messages</span>
            <select
              value={disappearingTtl}
              onChange={(e) => setDisappearingTtl(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#191F30] px-3 py-2 text-xs text-white"
            >
              <option value="">Off (Persist messages)</option>
              <option value="300">5 minutes</option>
              <option value="3600">1 hour</option>
              <option value="86400">24 hours</option>
            </select>
          </label>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setNewChatOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={selectedFriendIds.length === 0}>
              Create Chat
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
