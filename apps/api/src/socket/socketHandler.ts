import { Server, Socket } from 'socket.io';

export function setupSocket(io: Server): void {
  io.on('connection', (socket: Socket) => {
    console.log(`[SOCKET] Client connected: ${socket.id}`);

    // Join a specific turf room for live updates
    socket.on('join_turf_room', (turfId: string) => {
      socket.join(`turf:${turfId}`);
      console.log(`[SOCKET] Client ${socket.id} joined turf:${turfId}`);
    });

    // Leave room
    socket.on('leave_turf_room', (turfId: string) => {
      socket.leave(`turf:${turfId}`);
    });

    socket.on('disconnect', () => {
      console.log(`[SOCKET] Client disconnected: ${socket.id}`);
    });
  });
}

// Helper to broadcast slot change events
export function notifySlotUpdate(io: Server, turfId: string, date: string, payload: unknown): void {
  io.to(`turf:${turfId}`).emit('slot_updated', { turfId, date, payload });
}
