/**
 * GET /api/v1/zones
 * GET /api/v1/zones/:id
 */
import type { FastifyInstance } from 'fastify';
import { pool } from '../db/pool.js';
import { cacheGet, cacheSet } from '../cache/redis.js';
import type { ZoneSummary, RiskLevel, TrendDirection } from '../types/index.js';

function computeTrend(readings: Array<{ waterLevel: number; recordedAt: Date }>): { trend: TrendDirection; delta: number } {
  if (readings.length < 4) return { trend: 'STABLE', delta: 0 };
  const recent = readings.slice(-4);
  const deltaLevel = recent[recent.length - 1]!.waterLevel - recent[0]!.waterLevel;
  const deltaHours = (recent[recent.length - 1]!.recordedAt.getTime() - recent[0]!.recordedAt.getTime()) / 3_600_000;
  const rate = deltaHours > 0 ? deltaLevel / deltaHours : 0;
  const trend: TrendDirection = Math.abs(rate) < 0.01 ? 'STABLE' : rate > 0 ? 'RISING' : 'FALLING';
  return { trend, delta: +rate.toFixed(3) };
}

export async function zonesRoutes(fastify: FastifyInstance): Promise<void> {
  /**
   * GET /api/v1/zones
   * Returns all 7 zones with computed risk level, trend, and latest reading.
   * Cache: 60s
   */
  fastify.get('/', async (_req, reply) => {
    try {
      const cacheKey = 'zones:all';
      const cached = await cacheGet(cacheKey);
      if (cached) {
        return reply.send(JSON.parse(cached));
      }

      const result = await pool.query(`
        SELECT
          z.id, z.name, z.region, z.lat, z.lng, z.polygon_geojson,
          z.warning_threshold_m, z.flood_threshold_m, z.sensor_id,
          sr.water_level, sr.recorded_at AS last_updated,
          CASE
            WHEN sr.water_level >= z.flood_threshold_m             THEN 'CRITICAL'
            WHEN sr.water_level >= z.flood_threshold_m * 0.95      THEN 'HIGH'
            WHEN sr.water_level >= z.warning_threshold_m           THEN 'MEDIUM'
            WHEN sr.water_level >= z.warning_threshold_m * 0.80    THEN 'LOW'
            ELSE 'SAFE'
          END AS risk_level
        FROM zones z
        LEFT JOIN LATERAL (
          SELECT water_level, recorded_at
          FROM sensor_readings
          WHERE zone_id = z.id
          ORDER BY recorded_at DESC
          LIMIT 1
        ) sr ON true
        ORDER BY
          CASE
            WHEN sr.water_level >= z.flood_threshold_m             THEN 1
            WHEN sr.water_level >= z.flood_threshold_m * 0.95      THEN 2
            WHEN sr.water_level >= z.warning_threshold_m           THEN 3
            WHEN sr.water_level >= z.warning_threshold_m * 0.80    THEN 4
            ELSE 5
          END
      `);

      // Fetch trend readings for each zone
      const zoneIds = result.rows.map((r: { id: string }) => r.id);
      const trendResult = await pool.query(
        `SELECT zone_id, water_level, recorded_at FROM sensor_readings
         WHERE zone_id = ANY($1) AND recorded_at > NOW() - INTERVAL '2 hours'
         ORDER BY zone_id, recorded_at ASC`,
        [zoneIds]
      );

      const readingsByZone: Record<string, Array<{ waterLevel: number; recordedAt: Date }>> = {};
      for (const row of trendResult.rows as Array<{ zone_id: string; water_level: string; recorded_at: string }>) {
        if (!readingsByZone[row.zone_id]) readingsByZone[row.zone_id] = [];
        readingsByZone[row.zone_id]!.push({ waterLevel: parseFloat(row.water_level), recordedAt: new Date(row.recorded_at) });
      }

      const zones: ZoneSummary[] = result.rows.map((row: {
        id: string; name: string; region: string; lat: number; lng: number;
        polygon_geojson: any; warning_threshold_m: string; flood_threshold_m: string;
        sensor_id: string; water_level: string; last_updated: string; risk_level: RiskLevel;
      }) => {
        const { trend, delta } = computeTrend(readingsByZone[row.id] ?? []);
        return {
          id: row.id, name: row.name, region: row.region,
          coordinates: { lat: row.lat, lng: row.lng },
          polygon: row.polygon_geojson ?? null,
          riskLevel: row.risk_level,
          waterLevel: row.water_level ? parseFloat(row.water_level) : 0,
          warningThreshold: parseFloat(row.warning_threshold_m),
          floodThreshold: parseFloat(row.flood_threshold_m),
          trend, trendDelta: delta,
          lastUpdated: row.last_updated ?? new Date().toISOString(),
          sensorId: row.sensor_id,
        };
      });

      const response = {
        success: true,
        data: zones as any,
        meta: { count: zones.length, updatedAt: new Date().toISOString(), source: 'sensor_network' },
      };

      await cacheSet(cacheKey, JSON.stringify(response), 60);
      return reply.send(response);
    } catch (err) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: { code: 'DB_ERROR', message: (err as Error).message } });
    }
  });

  /**
   * GET /api/v1/zones/:id
   * Returns a single zone summary.
   */
  fastify.get<{ Params: { id: string } }>('/:id', async (req, reply) => {
    try {
      const { id } = req.params;
      const result = await pool.query('SELECT * FROM zones WHERE id=$1', [id]);
      if (!result.rows.length) {
        return reply.status(404).send({ success: false, error: { code: 'NOT_FOUND', message: `Zone ${id} not found` } });
      }
      return reply.send({ success: true, data: result.rows[0] });
    } catch (err) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: { code: 'DB_ERROR', message: (err as Error).message } });
    }
  });
}
