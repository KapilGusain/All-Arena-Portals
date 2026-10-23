import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';
    const token = typeof window !== 'undefined' ? localStorage.getItem('turf_owner_token') : null;

    socket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      withCredentials: true,
      reconnectionAttempts: 10,
      auth: { token },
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
