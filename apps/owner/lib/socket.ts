import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;
let ephemeralSocketToken: string | null = null;
let tokenExpiresAt = 0;

/**
 * Retrieves a short-lived (2 min) scoped socket ticket from the server in memory.
 * Does NOT persist long-lived session JWT in localStorage.
 */
export async function getSocketToken(): Promise<string | null> {
  const now = Date.now();
  if (ephemeralSocketToken && now < tokenExpiresAt - 15000) {
    return ephemeralSocketToken;
  }
  try {
    const res = await fetch('/api/auth/socket-token', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.socketToken) {
      ephemeralSocketToken = data.socketToken;
      tokenExpiresAt = Date.now() + 110 * 1000;
      return ephemeralSocketToken;
    }
  } catch {
    // ignore
  }
  return null;
}

export function getSocket(): Socket {
  if (!socket) {
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';

    socket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      withCredentials: true,
      reconnectionAttempts: 10,
    });

    socket.on('connect', () => {
      console.log('⚡ Connected to Turf Socket Server (Owner):', socket?.id);
    });

    socket.on('disconnect', () => {
      console.log('🔌 Disconnected from Turf Socket Server (Owner)');
    });
  }
  return socket;
}
