/**
 * utils/redis.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Singleton ioredis client for the Property Management System.
 *
 * Design decisions:
 *   • lazyConnect: true  — we connect explicitly so the app can start even if
 *     Redis is temporarily unavailable (graceful degradation).
 *   • enableOfflineQueue: false — commands issued while disconnected throw
 *     immediately instead of queuing silently; callers catch and fall through
 *     to the DB.
 *   • maxRetriesPerRequest: 1 — fail fast so a Redis blip never blocks a
 *     request for more than one retry round-trip.
 *
 * Graceful degradation: every function exported below is safe to call even
 * when Redis is down. They resolve to null/false/undefined so controllers
 * can fall through to Prisma without crashing.
 */

const Redis = require('ioredis');

// ─── Singleton ────────────────────────────────────────────────────────────────
let client = null;
let _connected = false;

const createClient = () => {
  const redisClient = new Redis({
    host:     process.env.REDIS_HOST     || '127.0.0.1',
    port:     parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD || undefined,
    db:       parseInt(process.env.REDIS_DB   || '0'),

    // Connection behaviour
    lazyConnect:         true,
    enableOfflineQueue:  false,
    maxRetriesPerRequest: 1,
    connectTimeout:      5000,  // 5 s to establish connection
    commandTimeout:      3000,  // 3 s per command

    // Reconnection strategy: exponential backoff capped at 30 s
    retryStrategy(times) {
      const delay = Math.min(1000 * Math.pow(2, times - 1), 30_000);
      console.warn(`[Redis] Reconnecting in ${delay}ms (attempt ${times})…`);
      return delay;
    },
  });

  redisClient.on('connect', () => {
    _connected = true;
    console.log('[Redis] ✅ Connected');
  });

  redisClient.on('ready', () => {
    _connected = true;
  });

  redisClient.on('error', (err) => {
    _connected = false;
    // Only log the message — full stack is noisy for network errors
    console.error('[Redis] ❌ Error:', err.message);
  });

  redisClient.on('close', () => {
    _connected = false;
    console.warn('[Redis] Connection closed');
  });

  redisClient.on('reconnecting', () => {
    _connected = false;
  });

  return redisClient;
};

// ─── Connect ──────────────────────────────────────────────────────────────────
const connect = async () => {
  if (!client) {
    client = createClient();
  }
  if (!_connected) {
    try {
      await client.connect();
    } catch (err) {
      console.error('[Redis] Initial connection failed:', err.message);
      console.warn('[Redis] Running without cache — will retry automatically');
    }
  }
  return client;
};

// ─── Health check ─────────────────────────────────────────────────────────────
const ping = async () => {
  try {
    if (!client || !_connected) return false;
    const result = await client.ping();
    return result === 'PONG';
  } catch {
    return false;
  }
};

// ─── Safe wrappers ────────────────────────────────────────────────────────────
// All wrappers catch errors and return null/false so controllers fall through
// to Prisma. Never let a Redis error bubble up to the user.

/**
 * GET a value — returns parsed object or null on miss/error
 */
const get = async (key) => {
  try {
    if (!client || !_connected) return null;
    const raw = await client.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.error(`[Redis] get(${key}) failed:`, err.message);
    return null;
  }
};

/**
 * SET a value with optional TTL in seconds.
 * Stores as JSON string.
 */
const set = async (key, value, ttlSeconds = null) => {
  try {
    if (!client || !_connected) return false;
    const serialized = JSON.stringify(value);
    if (ttlSeconds) {
      await client.set(key, serialized, 'EX', ttlSeconds);
    } else {
      await client.set(key, serialized);
    }
    return true;
  } catch (err) {
    console.error(`[Redis] set(${key}) failed:`, err.message);
    return false;
  }
};

/**
 * DELETE one or more keys.
 */
const del = async (...keys) => {
  try {
    if (!client || !_connected || keys.length === 0) return 0;
    return await client.del(...keys);
  } catch (err) {
    console.error(`[Redis] del(${keys}) failed:`, err.message);
    return 0;
  }
};

/**
 * DELETE all keys matching a glob pattern (e.g. "properties:*").
 * Uses SCAN to avoid blocking the server.
 */
const delPattern = async (pattern) => {
  try {
    if (!client || !_connected) return 0;
    let cursor = '0';
    let deleted = 0;
    do {
      const [nextCursor, keys] = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
      cursor = nextCursor;
      if (keys.length > 0) {
        deleted += await client.del(...keys);
      }
    } while (cursor !== '0');
    return deleted;
  } catch (err) {
    console.error(`[Redis] delPattern(${pattern}) failed:`, err.message);
    return 0;
  }
};

/**
 * EXISTS — returns true if key is present
 */
const exists = async (key) => {
  try {
    if (!client || !_connected) return false;
    const count = await client.exists(key);
    return count > 0;
  } catch {
    return false;
  }
};

/**
 * INCR with optional TTL — used by rate limiter.
 * Returns the new counter value.
 */
const incr = async (key, ttlSeconds = null) => {
  try {
    if (!client || !_connected) return null;
    const pipeline = client.pipeline();
    pipeline.incr(key);
    if (ttlSeconds) pipeline.expire(key, ttlSeconds);
    const results = await pipeline.exec();
    // results[0] = [err, value] for INCR
    return results[0][1];
  } catch (err) {
    console.error(`[Redis] incr(${key}) failed:`, err.message);
    return null;
  }
};

/**
 * TTL — returns seconds remaining, -1 (no expiry), -2 (key not found)
 */
const ttl = async (key) => {
  try {
    if (!client || !_connected) return -2;
    return await client.ttl(key);
  } catch {
    return -2;
  }
};

// ─── Disconnect ───────────────────────────────────────────────────────────────
const disconnect = async () => {
  if (client) {
    await client.quit();
    client    = null;
    _connected = false;
    console.log('[Redis] Disconnected');
  }
};

// ─── isConnected helper ───────────────────────────────────────────────────────
const isConnected = () => _connected;

// ─── Shutdown hooks ───────────────────────────────────────────────────────────
process.on('SIGTERM', disconnect);
process.on('SIGINT',  disconnect);

module.exports = {
  connect,
  disconnect,
  ping,
  isConnected,
  get,
  set,
  del,
  delPattern,
  exists,
  incr,
  ttl,
  // Expose raw client for advanced use (pipeline, transactions)
  getClient: () => client,
};