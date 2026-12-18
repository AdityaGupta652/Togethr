import { io, type Socket } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';

let socketInstance: Socket | null = null;
let currentToken: string | null = null;

export function connectSocket(accessToken: string): Socket {
  if (socketInstance && currentToken === accessToken) {
    if (!socketInstance.connected) socketInstance.connect();
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
  }

  currentToken = accessToken;
  socketInstance = io(SOCKET_URL || undefined, {
    auth: { token: accessToken },
    transports: ['websocket', 'polling'],
    autoConnect: true,
  });

  return socketInstance;
}

export function getSocket(): Socket | null {
  return socketInstance;
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    currentToken = null;
  }
}
