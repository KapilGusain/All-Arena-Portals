import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';

function parseCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(new RegExp(`(^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[2]) : null;
}

function verifyOwnerToken(token: string): { ownerId: string } | null {
  const secret = process.env.OWNER_JWT_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    console.error('[SOCKET ERROR] OWNER_JWT_SECRET or JWT_SECRET is not configured on API server.');
    return null;
  }
  try {
    const decoded = jwt.verify(token, secret) as { ownerId: string; scope?: string };
    if (decoded && decoded.ownerId) {
      return decoded;
    }
    return null;
  } catch {
    return null;
  }
}

export function setupSocket(io: Server): void {
  io.on('connection', (socket: Socket) => {
    console.log(`[SOCKET] Client connected: ${socket.id}`);

    // Join a specific turf room for live updates
    socket.on('join_turf_room', (turfId: string) => {
      if (!turfId || typeof turfId !== 'string') return;
      socket.join(`turf:${turfId}`);
      console.log(`[SOCKET] Client ${socket.id} joined turf:${turfId}`);
    });

    socket.on('leave_turf_room', (turfId: string) => {
      if (!turfId || typeof turfId !== 'string') return;
      socket.leave(`turf:${turfId}`);
      console.log(`[SOCKET] Client ${socket.id} left turf:${turfId}`);
    });

    // Join owner room for overall notifications across turfs (STRICTLY AUTHENTICATED)
    socket.on(
      'join_owner_room',
      (
        data: string | { ownerId: string; token?: string },
        callback?: (res: { success?: boolean; error?: string }) => void
      ) => {
        let targetOwnerId: string | undefined;
        let token: string | undefined;

        if (typeof data === 'string') {
          targetOwnerId = data;
          token =
            (socket.handshake.auth?.token as string) ||
            (socket.handshake.headers?.authorization?.replace('Bearer ', ''));
        } else if (data && typeof data === 'object') {
          targetOwnerId = data.ownerId;
          token =
            data.token ||
            (socket.handshake.auth?.token as string) ||
            (socket.handshake.headers?.authorization?.replace('Bearer ', ''));
        }

        if (!targetOwnerId) {
          socket.emit('socket_error', { message: 'Missing ownerId parameter' });
          if (callback) callback({ error: 'Missing ownerId parameter' });
          return;
        }

        if (!token) {
          token = parseCookie(socket.handshake.headers?.cookie, 'owner_auth_token') || undefined;
        }

        if (!token) {
          console.warn(
            `[SOCKET SECURITY] Unauthorized subscription attempt to owner:${targetOwnerId} (socket: ${socket.id})`
          );
          socket.emit('socket_error', { message: 'Authentication token required to join owner room' });
          if (callback) callback({ error: 'Unauthorized: Authentication token required' });
          return;
        }

        const decoded = verifyOwnerToken(token);
        if (!decoded || decoded.ownerId !== targetOwnerId) {
          console.warn(
            `[SOCKET SECURITY] Forbidden subscription attempt to owner:${targetOwnerId} with invalid/mismatched token (socket: ${socket.id})`
          );
          socket.emit('socket_error', { message: 'Forbidden: You do not have permission to join this owner room' });
          if (callback) callback({ error: 'Forbidden' });
          return;
        }

        socket.join(`owner:${targetOwnerId}`);
        console.log(`[SOCKET] Authenticated owner ${socket.id} joined owner:${targetOwnerId}`);
        if (callback) callback({ success: true });
      }
    );

    socket.on('leave_owner_room', (data: string | { ownerId: string }) => {
      const targetOwnerId = typeof data === 'string' ? data : data?.ownerId;
      if (!targetOwnerId) return;
      socket.leave(`owner:${targetOwnerId}`);
      console.log(`[SOCKET] Owner ${socket.id} left owner:${targetOwnerId}`);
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

// Broadcast new booking EXCLUSIVELY to authenticated owner room
export function notifyBookingCreated(io: Server, turfId: string, ownerId: string | undefined, booking: unknown): void {
  if (ownerId) {
    io.to(`owner:${ownerId}`).emit('booking_created', booking);
  }
}
