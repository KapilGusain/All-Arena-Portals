import express from 'express';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import { Server } from 'socket.io';

import { loggerMiddleware } from './middleware/logger';
import { errorHandler } from './middleware/errorHandler';
import { setupSocket } from './socket/socketHandler';

import { turfRouter } from './modules/turfs/turfRouter';
import { bookingRouter } from './modules/bookings/bookingRouter';
import { slotRouter } from './modules/slots/slotRouter';
import { ownerRouter } from './modules/owner/ownerRouter';

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  },
});

const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(loggerMiddleware);

// Socket setup
setupSocket(io);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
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
