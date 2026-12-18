import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { env } from '../config/env.js';
import { chatModel } from '../models/chat.model.js';
import { friendModel } from '../models/friend.model.js';
import { sessionModel } from '../models/session.model.js';
import { userModel } from '../models/user.model.js';
import { verifyAccessToken } from '../utils/jwt.js';
import {
  registerUserSocket,
  setIO,
  unregisterUserSocket,
} from './socketRegistry.js';
import { registerWatchRoomHandlers } from './watchRoom.socket.js';

interface SocketAuthData {
  userId: string;
  sessionId: string;
  email: string;
}

export function setupSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    },
  });

  setIO(io);

  // JWT & active session handshake authentication
  io.use(async (socket, next) => {
    try {
      const rawToken =
        typeof socket.handshake.auth?.token === 'string'
          ? socket.handshake.auth.token
          : undefined;
      if (!rawToken) {
        next(new Error('Authentication required'));
        return;
      }

      const payload = verifyAccessToken(rawToken);
      const session = await sessionModel.findActiveById(payload.sessionId);
      if (!session || session.user_id !== payload.sub) {
        next(new Error('Session expired or revoked'));
        return;
      }

      socket.data.auth = {
        userId: payload.sub,
        sessionId: payload.sessionId,
        email: payload.email,
      } satisfies SocketAuthData;
      next();
    } catch {
      next(new Error('Invalid authentication token'));
    }
  });

  io.on('connection', async (socket: Socket) => {
    const auth = socket.data.auth as SocketAuthData | undefined;
    if (!auth) {
      socket.disconnect(true);
      return;
    }

    const { userId } = auth;
    socket.join(`user:${userId}`);
    registerWatchRoomHandlers(io, socket, userId);

    const becameOnline = registerUserSocket(userId, socket.id);
    if (becameOnline) {
      try {
        await userModel.updateLastSeen(userId);
        const friendIds = await friendModel.listFriendIds(userId);
        for (const fid of friendIds) {
          io.to(`user:${fid}`).emit('presence:update', {
            userId,
            status: 'online',
            lastSeenAt: new Date().toISOString(),
          });
        }
      } catch {
        // Ignore non-fatal presence broadcast errors
      }
    }

    socket.on('chat:join', async (conversationId: string) => {
      if (typeof conversationId !== 'string') return;
      try {
        const isMember = await chatModel.isParticipant(conversationId, userId);
        if (!isMember) {
          socket.emit('chat:error', { message: 'Access denied to conversation' });
          return;
        }
        socket.join(`conv:${conversationId}`);
      } catch {
        socket.emit('chat:error', { message: 'Unable to join conversation channel' });
      }
    });

    socket.on('chat:leave', (conversationId: string) => {
      if (typeof conversationId !== 'string') return;
      socket.leave(`conv:${conversationId}`);
    });

    socket.on('chat:typing', async (payload: { conversationId: string; isTyping: boolean }) => {
      if (!payload?.conversationId) return;
      try {
        const isMember = await chatModel.isParticipant(payload.conversationId, userId);
        if (!isMember) return;
        socket.to(`conv:${payload.conversationId}`).emit('chat:typing', {
          conversationId: payload.conversationId,
          userId,
          isTyping: Boolean(payload.isTyping),
        });
      } catch {
        // Ignore
      }
    });

    socket.on('chat:read', async (payload: { conversationId: string }) => {
      if (!payload?.conversationId) return;
      try {
        const isMember = await chatModel.isParticipant(payload.conversationId, userId);
        if (!isMember) return;
        await chatModel.markConversationRead(payload.conversationId, userId);
        socket.to(`conv:${payload.conversationId}`).emit('chat:receipt', {
          conversationId: payload.conversationId,
          userId,
          readAt: new Date().toISOString(),
        });
      } catch {
        // Ignore
      }
    });

    socket.on('disconnect', async () => {
      const wentOffline = unregisterUserSocket(userId, socket.id);
      if (wentOffline) {
        try {
          await userModel.updateLastSeen(userId);
          const friendIds = await friendModel.listFriendIds(userId);
          for (const fid of friendIds) {
            io.to(`user:${fid}`).emit('presence:update', {
              userId,
              status: 'offline',
              lastSeenAt: new Date().toISOString(),
            });
          }
        } catch {
          // Ignore
        }
      }
    });
  });

  return io;
}
