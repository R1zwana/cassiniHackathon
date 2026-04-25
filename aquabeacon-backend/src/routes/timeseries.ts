/**
 * GET /api/v1/zones/:id/timeseries
 */
import type { FastifyInstance } from 'fastify';
import { pool } from '../db/pool.js';

export async function timeseriesRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.get<{ Params: { id: string }; Querystring: { hours?: string } }>(
    '/:id/timeseries',
    async (req, reply) => {
      try {
        const { id } = req.params;
        const hours = Math.min(168, Math.max(1, parseInt(req.query.hours ?? '24', 10)));

        const zoneRes = await pool.query(
          'SELECT name, warning_threshold_m, flood_threshold_m FROM zones WHERE id=$1', [id]
        );
        if (!zoneRes.rows.length) {
          return reply.status(404).send({ success: false, error: { code: 'NOT_FOUND', message: `Zone ${id} not found` } });
        }
        const zone = zoneRes.rows[0] as { name: string; warning_threshold_m: string; flood_threshold_m: string };

        const readingsRes = await pool.query(
          `SELECT water_level, rainfall_mm, recorded_at FROM sensor_readings
           WHERE zone_id=$1 AND recorded_at > NOW() - INTERVAL '1 hour' * $2
           ORDER BY recorded_at ASC`,
          [id, hours]
        );

        const readings = readingsRes.rows.map((r: { water_level: string; rainfall_mm: string | null; recorded_at: string }) => ({
          timestamp: r.recorded_at,
          level: parseFloat(r.water_level),
          rainfall: r.rainfall_mm ? parseFloat(r.rainfall_mm) : undefined,
        }));

        const currentLevel = readings.length > 0 ? readings[readings.length - 1]!.level : 0;

        return reply.send({
          success: true,
          data: {
            zoneId: id,
            zoneName: zone.name,
            waterLevel: currentLevel,
            warningThreshold: parseFloat(zone.warning_threshold_m),
            floodThreshold: parseFloat(zone.flood_threshold_m),
            readings,
          },
          meta: { count: readings.length, updatedAt: new Date().toISOString() },
        });
      } catch (err) {
        fastify.log.error(err);
        return reply.status(500).send({ success: false, error: { code: 'DB_ERROR', message: (err as Error).message } });
      }
    }
  );
}
