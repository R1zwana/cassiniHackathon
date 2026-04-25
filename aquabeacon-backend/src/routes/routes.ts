/**
 * GET   /api/v1/routes
 * PATCH /api/v1/routes/:id/status
 */
import type { FastifyInstance } from 'fastify';
import { pool } from '../db/pool.js';
import { alertBroadcaster } from '../websocket/AlertBroadcaster.js';
import type { RouteStatus } from '../types/index.js';

export async function routesRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.get('/', async (_req, reply) => {
    try {
      const result = await pool.query('SELECT * FROM evacuation_routes ORDER BY id');
      const routes = result.rows.map((r: {
        id: string; name: string; status: RouteStatus; geometry_geojson: object;
        capacity: string | null; description: string | null; color_hex: string | null;
      }) => ({
        id: r.id, name: r.name, status: r.status,
        geometry: r.geometry_geojson,
        capacity: r.capacity, description: r.description, colorHex: r.color_hex,
      }));
      return reply.send({ success: true, data: routes, meta: { count: routes.length } });
    } catch (err) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: { code: 'DB_ERROR', message: (err as Error).message } });
    }
  });

  fastify.patch<{ Params: { id: string }; Body: { status: RouteStatus } }>(
    '/:id/status',
    async (req, reply) => {
      try {
        const { status } = req.body;
        if (!['OPEN', 'CLOSED', 'CONGESTED'].includes(status)) {
          return reply.status(400).send({ success: false, error: { code: 'VALIDATION_ERROR', message: 'status must be OPEN, CLOSED, or CONGESTED' } });
        }
        const result = await pool.query(
          'UPDATE evacuation_routes SET status=$1 WHERE id=$2 RETURNING *', [status, req.params.id]
        );
        if (!result.rows.length) {
          return reply.status(404).send({ success: false, error: { code: 'NOT_FOUND', message: `Route ${req.params.id} not found` } });
        }
        alertBroadcaster.broadcastRouteStatusChanged(req.params.id, status);
        return reply.send({ success: true, data: result.rows[0] });
      } catch (err) {
        fastify.log.error(err);
        return reply.status(500).send({ success: false, error: { code: 'DB_ERROR', message: (err as Error).message } });
      }
    }
  );
}
