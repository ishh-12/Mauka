import mongoose from 'mongoose';
import logger from '../utils/logger.js';

let isConnected = false;
let memoryServer = null;

const connectionOptions = {
  serverSelectionTimeoutMS: process.env.NODE_ENV === 'production' ? 10000 : 3500,
  socketTimeoutMS: 45000,
  maxPoolSize: 10,
  minPoolSize: 2,
};

function attachConnectionListeners() {
  mongoose.connection.on('error', (err) => {
    logger.error('MongoDB connection error:', err.message);
    isConnected = false;
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected');
    isConnected = false;
  });

  mongoose.connection.on('reconnected', () => {
    logger.info('MongoDB reconnected');
    isConnected = true;
  });
}

export async function connectDatabase() {
  if (isConnected && mongoose.connection.readyState === 1) return;

  const uri = process.env.MONGODB_URI;

  if (uri) {
    try {
      await mongoose.connect(uri, connectionOptions);
      isConnected = true;
      attachConnectionListeners();
      logger.info('MongoDB connected successfully');
      return;
    } catch (error) {
      logger.warn(`Primary MongoDB connection failed (${error.message})`);
      if (process.env.NODE_ENV === 'production') {
        throw error;
      }
    }
  } else if (process.env.NODE_ENV === 'production') {
    throw new Error('MONGODB_URI is not defined in environment variables');
  }

  // Development/test fallback: spin up an in-memory MongoDB instance so the server runs cleanly
  try {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      instance: { dbName: 'career-copilot' },
    });
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri, connectionOptions);
    isConnected = true;
    attachConnectionListeners();
    logger.info('MongoDB connected via in-memory fallback (mongodb-memory-server)');
  } catch (memErr) {
    logger.error('In-memory MongoDB fallback failed:', memErr.message);
    throw memErr;
  }
}

export async function disconnectDatabase() {
  await mongoose.connection.close();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  isConnected = false;
}

export function getConnectionStatus() {
  return {
    isConnected,
    readyState: mongoose.connection.readyState,
    usingMemoryFallback: Boolean(memoryServer),
  };
}

export default connectDatabase;
