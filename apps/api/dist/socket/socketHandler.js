"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupSocket = setupSocket;
exports.notifySlotUpdate = notifySlotUpdate;
exports.notifyBookingCreated = notifyBookingCreated;
function setupSocket(io) {
    io.on('connection', (socket) => {
        console.log(`[SOCKET] Client connected: ${socket.id}`);
        // Join a specific turf room for live updates
        socket.on('join_turf_room', (turfId) => {
            if (!turfId)
                return;
            socket.join(`turf:${turfId}`);
            console.log(`[SOCKET] Client ${socket.id} joined turf:${turfId}`);
        });
        socket.on('leave_turf_room', (turfId) => {
            if (!turfId)
                return;
            socket.leave(`turf:${turfId}`);
            console.log(`[SOCKET] Client ${socket.id} left turf:${turfId}`);
        });
        // Join owner room for overall notifications across turfs
        socket.on('join_owner_room', (ownerId) => {
            if (!ownerId)
                return;
            socket.join(`owner:${ownerId}`);
            console.log(`[SOCKET] Owner ${socket.id} joined owner:${ownerId}`);
        });
        socket.on('leave_owner_room', (ownerId) => {
            if (!ownerId)
                return;
            socket.leave(`owner:${ownerId}`);
        });
        socket.on('disconnect', () => {
            console.log(`[SOCKET] Client disconnected: ${socket.id}`);
        });
    });
}
// Broadcast slot changes to clients watching a specific turf
function notifySlotUpdate(io, turfId, date, payload) {
    io.to(`turf:${turfId}`).emit('slot_updated', { turfId, date, payload });
}
// Broadcast new booking to turf room and owner room
function notifyBookingCreated(io, turfId, ownerId, booking) {
    io.to(`turf:${turfId}`).emit('booking_created', booking);
    if (ownerId) {
        io.to(`owner:${ownerId}`).emit('booking_created', booking);
    }
}
