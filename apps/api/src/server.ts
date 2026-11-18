import express from 'express';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { Server } from 'socket.io';

import { loggerMiddleware } from './middleware/logger';
import { errorHandler } from './middleware/errorHandler';
import { setupSocket } from './socket/socketHandler';

import { turfRouter } from './modules/turfs/turfRouter';
import { bookingRouter } from './modules/bookings/bookingRouter';
import { slotRouter } from './modules/slots/slotRouter';
import { ownerRouter } from './modules/owner/ownerRouter';

dotenv.config();
// Also attempt loading project root .env if not already set
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const app = express();
const server = http.createServer(app);

// Disable X-Powered-By header
app.disable('x-powered-by');

const defaultAllowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001',
  'http://127.0.0.1:3002',
];

const allowedOrigins: string[] = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
  : defaultAllowedOrigins;

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser requests (like server-to-server or tools) if no origin header
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
};

const io = new Server(server, {
  cors: {
    origin: allowedOrigins.includes('*') ? '*' : allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  },
});

const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors(corsOptions));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(express.json());
app.use(loggerMiddleware);

// Socket setup
setupSocket(io);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Broadcast endpoint for microservices / Next.js API routes (AUTHENTICATED)
app.post('/api/realtime/broadcast', (req, res) => {
  const secretHeader = req.headers['x-broadcast-secret'];
  const expectedSecret = process.env.INTERNAL_BROADCAST_SECRET || process.env.JWT_SECRET;

  if (!expectedSecret || secretHeader !== expectedSecret) {
    res.status(401).json({
      success: false,
      error: 'Unauthorized: Invalid or missing broadcast secret',
    });
    return;
  }

  const { event, turfId, ownerId, date, payload } = req.body;
  if (!event) {
    res.status(400).json({ success: false, error: 'Event name required' });
    return;
  }

  // CRITICAL PRIVACY CONTROL:
  // Customer personal details (booking_created) must NEVER be broadcast to public turf rooms.

  if (event === 'booking_created') {
    if (ownerId) {
      io.to(`owner:${ownerId}`).emit('booking_created', payload);
    }
  } else if (event === 'slot_updated') {
    if (turfId) {
      io.to(`turf:${turfId}`).emit('slot_updated', payload);
    }
    if (ownerId) {
      io.to(`owner:${ownerId}`).emit('slot_updated', payload);
    }
  } else {
    if (turfId) {
      io.to(`turf:${turfId}`).emit(event, payload);
    }
    if (ownerId) {
      io.to(`owner:${ownerId}`).emit(event, payload);
    }
    if (!turfId && !ownerId) {
      io.emit(event, payload);
    }
  }

  res.json({ success: true });
});

// API Module Routes
app.use('/api/turfs', turfRouter);
app.use('/api/bookings', bookingRouter);
app.use('/api/slots', slotRouter);
app.use('/api/owner', ownerRouter);

// Global Error Handler
app.use(errorHandler);

if (process.env.NODE_ENV !== 'test') {
  server.listen(PORT, () => {
    console.log(`🚀 [TURF API] Server running on http://localhost:${PORT}`);
  });
}

export { app, server, io };
