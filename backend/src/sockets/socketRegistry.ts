import type { Server } from 'socket.io';

let ioInstance: Server | null = null;
const onlineUsers = new Map<string, Set<string>>();

export function setIO(io: Server): void {
  ioInstance = io;
}

export function getIO(): Server | null {
  return ioInstance;
}

export function registerUserSocket(userId: string, socketId: string): boolean {
  const existing = onlineUsers.get(userId);
  const becameOnline = !existing || existing.size === 0;
  const next = existing ?? new Set<string>();
  next.add(socketId);
  onlineUsers.set(userId, next);
  return becameOnline;
}

export function unregisterUserSocket(userId: string, socketId: string): boolean {
  const existing = onlineUsers.get(userId);
  if (!existing) return false;
  existing.delete(socketId);
  if (existing.size === 0) {
    onlineUsers.delete(userId);
    return true;
  }
  return false;
}

export function isUserOnline(userId: string): boolean {
  const sockets = onlineUsers.get(userId);
  return Boolean(sockets && sockets.size > 0);
}
