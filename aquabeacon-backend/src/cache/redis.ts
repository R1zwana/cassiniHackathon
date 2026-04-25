/**
 * ioredis client singleton.
 * Gracefully handles connection errors so the app can run
 * without Redis (falls back to no-cache mode).
 */

import { Redis } from 'ioredis';
import { config } from '../config/index.js';

let redisClient: Redis | null = null;
let redisAvailable = false;

export function getRedis(): Redis | null {
  return redisClient;
}

export function isRedisAvailable(): boolean {
  return redisAvailable;
}

export async function initRedis(): Promise<void> {
  try {
    redisClient = new Redis(config.redisUrl, {
      maxRetriesPerRequest: 2,
      connectTimeout: 3000,
      lazyConnect: true,
    });

    redisClient.on('error', (err: Error) => {
      if (redisAvailable) {
        console.warn('[Redis] Connection lost:', err.message);
        redisAvailable = false;
      }
    });

    redisClient.on('ready', () => {
      redisAvailable = true;
      console.info('[Redis] Connected');
    });

    await redisClient.connect();
  } catch (err) {
    console.warn('[Redis] Unavailable — caching disabled:', (err as Error).message);
    redisAvailable = false;
  }
}

/**
 * Get a cached value. Returns null if Redis is unavailable or key missing.
 */
export async function cacheGet(key: string): Promise<string | null> {
  if (!redisClient || !redisAvailable) return null;
  try {
    return await redisClient.get(key);
  } catch {
    return null;
  }
}

/**
 * Set a cached value with TTL in seconds.
 */
export async function cacheSet(key: string, value: string, ttlSeconds: number): Promise<void> {
  if (!redisClient || !redisAvailable) return;
  try {
    await redisClient.setex(key, ttlSeconds, value);
  } catch {
    // swallow — cache is best-effort
  }
}

export async function closeRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.quit();
  }
}
