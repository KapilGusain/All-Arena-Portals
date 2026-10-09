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
const socket_io_1 = require("socket.io");
const logger_1 = require("./middleware/logger");
const errorHandler_1 = require("./middleware/errorHandler");
const socketHandler_1 = require("./socket/socketHandler");
const turfRouter_1 = require("./modules/turfs/turfRouter");
const bookingRouter_1 = require("./modules/bookings/bookingRouter");
const slotRouter_1 = require("./modules/slots/slotRouter");
const ownerRouter_1 = require("./modules/owner/ownerRouter");
dotenv_1.default.config();
const app = (0, express_1.default)();
exports.app = app;
const server = http_1.default.createServer(app);
exports.server = server;
const io = new socket_io_1.Server(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    },
});
exports.io = io;
const PORT = process.env.PORT || 5000;
// Middleware
app.use((0, cors_1.default)());
app.use(express_1.default.json());
app.use(logger_1.loggerMiddleware);
// Socket setup
(0, socketHandler_1.setupSocket)(io);
// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
// Broadcast endpoint for microservices / Next.js API routes
app.post('/api/realtime/broadcast', (req, res) => {
    const { event, turfId, ownerId, date, payload } = req.body;
    if (!event) {
        res.status(400).json({ success: false, error: 'Event name required' });
        return;
    }
    if (turfId) {
        io.to(`turf:${turfId}`).emit(event, payload);
    }
    if (ownerId) {
        io.to(`owner:${ownerId}`).emit(event, payload);
    }
    if (!turfId && !ownerId) {
        io.emit(event, payload);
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
