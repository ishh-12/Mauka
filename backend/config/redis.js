import IORedis from 'ioredis';
import logger from '../utils/logger.js';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

let redisReady = false;
let cacheClient = null;

// Shared IORedis connection used by BullMQ queues and workers
export const bullMQConnection = new IORedis(REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  lazyConnect: true,
  connectTimeout: 3000,
  retryStrategy: (times) => {
    if (times > 3) {
      return null;
    }
    return Math.min(times * 300, 1500);
  },
});

bullMQConnection.on('ready', () => {
  redisReady = true;
  logger.info('BullMQ Redis connected');
});
bullMQConnection.on('close', () => {
  redisReady = false;
});
bullMQConnection.on('error', (err) => {
  redisReady = false;
  logger.warn('BullMQ Redis unavailable:', err.message);
});

export function isRedisAvailable() {
  return redisReady || (cacheClient?.status === 'ready');
}

export async function connectRedis() {
  if (cacheClient && cacheClient.status === 'ready') return cacheClient;

  cacheClient = new IORedis(REDIS_URL, {
    lazyConnect: true,
    connectTimeout: 3000,
    maxRetriesPerRequest: 2,
    retryStrategy: (times) => {
      if (times > 3) return null;
      return Math.min(times * 300, 1500);
    },
  });

  cacheClient.on('ready', () => {
    redisReady = true;
    logger.info('Cache Redis connected');
  });
  cacheClient.on('close', () => {
    redisReady = false;
  });
  cacheClient.on('error', (err) => {
    redisReady = false;
    logger.warn('Cache Redis unavailable:', err.message);
  });

  await cacheClient.connect();
  try {
    await bullMQConnection.connect();
  } catch {
    // BullMQ connection may already be connecting
  }
  redisReady = true;
  return cacheClient;
}

export function getRedisClient() {
  return cacheClient || bullMQConnection;
}

export async function cacheSet(key, value, ttlSeconds = 300) {
  if (!isRedisAvailable()) return;
  try {
    await getRedisClient().set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch (err) {
    logger.warn('cacheSet skipped:', err.message);
  }
}

export async function cacheGet(key) {
  if (!isRedisAvailable()) return null;
  try {
    const data = await getRedisClient().get(key);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

export async function cacheDelete(key) {
  if (!isRedisAvailable()) return;
  try {
    await getRedisClient().del(key);
  } catch {
    // no-op
  }
}

export async function cacheClearPattern(pattern) {
  if (!isRedisAvailable()) return;
  try {
    const client = getRedisClient();
    const keys = await client.keys(pattern);
    if (keys.length > 0) await client.del(...keys);
  } catch {
    // no-op
  }
}

export default { connectRedis, getRedisClient, isRedisAvailable, cacheSet, cacheGet, cacheDelete };
