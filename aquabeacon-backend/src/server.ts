/**
 * AquaBeacon Server Entry Point
 * Initialises DB, Redis, starts Fastify, and launches background jobs.
 */
import { buildApp } from './app.js';
import { config } from './config/index.js';
import { pool } from './db/pool.js';
import { initRedis, closeRedis } from './cache/redis.js';
import { startDataRefreshJob } from './jobs/DataRefreshJob.js';
import { alertBroadcaster } from './websocket/AlertBroadcaster.js';

async function main(): Promise<void> {
  // 1. Verify DB connection
  try {
    await pool.query('SELECT 1');
    console.info('[DB] PostgreSQL connected');
  } catch (err) {
    console.error('[DB] Cannot connect to PostgreSQL:', (err as Error).message);
    console.error('Ensure DATABASE_URL is correct and the database is running.');
    process.exit(1);
  }

  // 2. Init Redis (non-fatal — degraded to no-cache mode)
  await initRedis();

  // 3. Build and start Fastify
  const app = buildApp();

  try {
    await app.listen({ port: config.port, host: config.host });
    console.info(`[Server] AquaBeacon API listening on http://${config.host}:${config.port}`);
    console.info(`[Server] WebSocket endpoint: ws://${config.host}:${config.port}/ws`);
  } catch (err) {
    console.error('[Server] Failed to start:', (err as Error).message);
    process.exit(1);
  }

  // 4. Start heartbeat
  const heartbeatTimer = setInterval(() => {
    alertBroadcaster.sendHeartbeat();
  }, config.wsHeartbeatIntervalMs);

  // 5. Start data refresh job
  const refreshTimer = startDataRefreshJob();

  // 6. Graceful shutdown
  const shutdown = async (signal: string) => {
    console.info(`[Server] ${signal} received — shutting down gracefully`);
    clearInterval(heartbeatTimer);
    clearInterval(refreshTimer);
    await app.close();
    await closeRedis();
    await pool.end();
    process.exit(0);
  };

  process.on('SIGTERM', () => { void shutdown('SIGTERM'); });
  process.on('SIGINT',  () => { void shutdown('SIGINT'); });
}

main().catch((err: Error) => {
  console.error('[Server] Unhandled startup error:', err.message);
  process.exit(1);
});
