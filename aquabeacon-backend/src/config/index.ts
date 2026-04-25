/**
 * AquaBeacon Configuration
 *
 * Parses and validates all environment variables at startup using Zod.
 * The server will refuse to start if any required variable is missing or invalid.
 */

import 'dotenv/config';
import { z } from 'zod';

const configSchema = z.object({
  port: z.coerce.number().int().positive().default(3001),
  host: z.string().default('0.0.0.0'),
  nodeEnv: z.enum(['development', 'production', 'test']).default('development'),

  // PostgreSQL
  databaseUrl: z.string().min(1, 'DATABASE_URL is required'),
  dbPoolMax: z.coerce.number().int().positive().default(10),
  dbPoolIdleTimeout: z.coerce.number().int().positive().default(30000),

  // Redis
  redisUrl: z.string().min(1, 'REDIS_URL is required'),
  cacheTtlSeconds: z.coerce.number().int().positive().default(300),

  // Copernicus APIs (optional — fallback to synthetic if missing)
  copernicusCdsUrl: z.string().url().default('https://cds.climate.copernicus.eu/api/v2'),
  copernicusCdsKey: z.string().optional(),
  efasApiUrl: z.string().url().default('https://www.efas.eu/api'),
  efasApiKey: z.string().optional(),
  cemsUrl: z.string().url().default('https://emergency.copernicus.eu/mapping/ows/download'),

  // Job intervals
  dataRefreshIntervalMs: z.coerce.number().int().positive().default(300000),
  wsHeartbeatIntervalMs: z.coerce.number().int().positive().default(30000),

  // CORS
  corsOrigin: z.string().default('http://localhost:5173'),
});

const parseResult = configSchema.safeParse({
  port: process.env['PORT'],
  host: process.env['HOST'],
  nodeEnv: process.env['NODE_ENV'],
  databaseUrl: process.env['DATABASE_URL'],
  dbPoolMax: process.env['DB_POOL_MAX'],
  dbPoolIdleTimeout: process.env['DB_POOL_IDLE_TIMEOUT'],
  redisUrl: process.env['REDIS_URL'],
  cacheTtlSeconds: process.env['CACHE_TTL_SECONDS'],
  copernicusCdsUrl: process.env['COPERNICUS_CDS_URL'],
  copernicusCdsKey: process.env['COPERNICUS_CDS_KEY'],
  efasApiUrl: process.env['EFAS_API_URL'],
  efasApiKey: process.env['EFAS_API_KEY'],
  cemsUrl: process.env['CEMS_RAPID_MAPPING_URL'],
  dataRefreshIntervalMs: process.env['DATA_REFRESH_INTERVAL_MS'],
  wsHeartbeatIntervalMs: process.env['WS_HEARTBEAT_INTERVAL_MS'],
  corsOrigin: process.env['CORS_ORIGIN'],
});

if (!parseResult.success) {
  const issues = parseResult.error.issues
    .map((i) => `  • ${i.path.join('.')}: ${i.message}`)
    .join('\n');
  console.error(`\n❌ AquaBeacon: Invalid configuration\n${issues}\n`);
  console.error('Copy .env.example to .env and fill in the required values.\n');
  process.exit(1);
}

export const config = parseResult.data;
export type Config = typeof config;
