import { Server as SocketIO } from 'socket.io';
import { setSocketIO } from '../notifications/notificationService.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { registerAgentSocket } from './agentSocket.js';
import { registerNotificationSocket } from './notificationSocket.js';
import logger from '../utils/logger.js';

export function createSocketServer(httpServer) {
  const io = new SocketIO(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  setSocketIO(io);

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));
      const decoded = verifyAccessToken(token);
      socket.userId = decoded.userId;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.userId;
    socket.join(`user:${userId}`);
    logger.info(`[Socket] User ${userId} connected`);

    registerAgentSocket(io, socket);
    registerNotificationSocket(io, socket);

    socket.on('disconnect', () => {
      logger.info(`[Socket] User ${userId} disconnected`);
    });
  });

  return io;
}
