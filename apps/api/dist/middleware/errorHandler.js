"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = errorHandler;
function errorHandler(err, req, res, 
// eslint-disable-next-line @typescript-eslint/no-unused-vars
next) {
    console.error('[API ERROR]', err.stack || err.message);
    res.status(500).json({
        success: false,
        error: err.message || 'Internal Server Error',
    });
}
