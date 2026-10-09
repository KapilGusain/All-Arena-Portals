import { Server, Socket } from 'socket.io';

export function setupSocket(io: Server): void {
  io.on('connection', (socket: Socket) => {
    console.log(`[SOCKET] Client connected: ${socket.id}`);

    // Join a specific turf room for live updates
    socket.on('join_turf_room', (turfId: string) => {
      if (!turfId) return;
      socket.join(`turf:${turfId}`);
      console.log(`[SOCKET] Client ${socket.id} joined turf:${turfId}`);
    });

    socket.on('leave_turf_room', (turfId: string) => {
      if (!turfId) return;
      socket.leave(`turf:${turfId}`);
      console.log(`[SOCKET] Client ${socket.id} left turf:${turfId}`);
    });

    // Join owner room for overall notifications across turfs
    socket.on('join_owner_room', (ownerId: string) => {
      if (!ownerId) return;
      socket.join(`owner:${ownerId}`);
      console.log(`[SOCKET] Owner ${socket.id} joined owner:${ownerId}`);
    });

    socket.on('leave_owner_room', (ownerId: string) => {
      if (!ownerId) return;
      socket.leave(`owner:${ownerId}`);
    });

    socket.on('disconnect', () => {
      console.log(`[SOCKET] Client disconnected: ${socket.id}`);
    });
  });
}

// Broadcast slot changes to clients watching a specific turf
export function notifySlotUpdate(io: Server, turfId: string, date: string, payload: unknown): void {
  io.to(`turf:${turfId}`).emit('slot_updated', { turfId, date, payload });
}

// Broadcast new booking to turf room and owner room
export function notifyBookingCreated(io: Server, turfId: string, ownerId: string | undefined, booking: unknown): void {
  io.to(`turf:${turfId}`).emit('booking_created', booking);
  if (ownerId) {
    io.to(`owner:${ownerId}`).emit('booking_created', booking);
  }
}

