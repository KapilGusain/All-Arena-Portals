"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.io = exports.server = exports.app = void 0;
const express_1 = __importDefault(require("express"));
const http_1 = __importDefault(require("http"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
const socket_io_1 = require("socket.io");
const logger_1 = require("./middleware/logger");
const errorHandler_1 = require("./middleware/errorHandler");
const socketHandler_1 = require("./socket/socketHandler");
const turfRouter_1 = require("./modules/turfs/turfRouter");
const bookingRouter_1 = require("./modules/bookings/bookingRouter");
const slotRouter_1 = require("./modules/slots/slotRouter");
const ownerRouter_1 = require("./modules/owner/ownerRouter");
dotenv_1.default.config();
// Also attempt loading project root .env if not already set
dotenv_1.default.config({ path: path_1.default.resolve(__dirname, '../../../.env') });
const app = (0, express_1.default)();
exports.app = app;
const server = http_1.default.createServer(app);
exports.server = server;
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
const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
    : defaultAllowedOrigins;
const corsOptions = {
    origin: (origin, callback) => {
        // Allow non-browser requests (like server-to-server or tools) if no origin header
        if (!origin)
            return callback(null, true);
        if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
            return callback(null, true);
        }
        return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
};
const io = new socket_io_1.Server(server, {
    cors: {
        origin: allowedOrigins.includes('*') ? '*' : allowedOrigins,
        credentials: true,
        methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    },
});
exports.io = io;
const PORT = process.env.PORT || 5000;
// Middleware
app.use((0, cors_1.default)(corsOptions));
app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
});
app.use(express_1.default.json());
app.use(logger_1.loggerMiddleware);
// Socket setup
(0, socketHandler_1.setupSocket)(io);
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
    }
    else if (event === 'slot_updated') {
        if (turfId) {
            io.to(`turf:${turfId}`).emit('slot_updated', payload);
        }
        if (ownerId) {
            io.to(`owner:${ownerId}`).emit('slot_updated', payload);
        }
    }
    else {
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
app.use('/api/turfs', turfRouter_1.turfRouter);
app.use('/api/bookings', bookingRouter_1.bookingRouter);
app.use('/api/slots', slotRouter_1.slotRouter);
app.use('/api/owner', ownerRouter_1.ownerRouter);
// Global Error Handler
app.use(errorHandler_1.errorHandler);
if (process.env.NODE_ENV !== 'test') {
    server.listen(PORT, () => {
        console.log(`🚀 [TURF API] Server running on http://localhost:${PORT}`);
    });
}
