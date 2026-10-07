"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupSocket = setupSocket;
exports.notifySlotUpdate = notifySlotUpdate;
function setupSocket(io) {
    io.on('connection', (socket) => {
        console.log(`[SOCKET] Client connected: ${socket.id}`);
        // Join a specific turf room for live updates
        socket.on('join_turf_room', (turfId) => {
            socket.join(`turf:${turfId}`);
            console.log(`[SOCKET] Client ${socket.id} joined turf:${turfId}`);
        });
        // Leave room
        socket.on('leave_turf_room', (turfId) => {
            socket.leave(`turf:${turfId}`);
        });
        socket.on('disconnect', () => {
            console.log(`[SOCKET] Client disconnected: ${socket.id}`);
        });
    });
}
// Helper to broadcast slot change events
function notifySlotUpdate(io, turfId, date, payload) {
    io.to(`turf:${turfId}`).emit('slot_updated', { turfId, date, payload });
}
