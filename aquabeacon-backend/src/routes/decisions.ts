/**
 * GET /api/v1/decisions
 */
import type { FastifyInstance } from 'fastify';
import { pool } from '../db/pool.js';
import type { Decision, DecisionType, DecisionPriority } from '../types/index.js';

export async function decisionsRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.get<{ Querystring: { status?: string } }>('/', async (req, reply) => {
    try {
      const status = req.query.status ?? 'active';
      let whereClause = '';
      if (status === 'active') whereClause = 'WHERE d.acknowledged = FALSE';
      else if (status === 'acknowledged') whereClause = 'WHERE d.acknowledged = TRUE';

      const result = await pool.query(`
        SELECT d.*, z.name AS zone_name FROM decisions d
        JOIN zones z ON z.id = d.zone_id
        ${whereClause}
        ORDER BY
          CASE d.priority WHEN 'CRITICAL' THEN 1 WHEN 'HIGH' THEN 2 ELSE 3 END,
          d.created_at DESC
        LIMIT 100
      `);

      const decisions: Decision[] = result.rows.map((r: {
        id: string; zone_id: string; type: DecisionType; priority: DecisionPriority;
        message: string; acknowledged: boolean; related_route_id: string | null;
        created_at: string; expires_at: string | null;
      }) => ({
        id: r.id, zoneId: r.zone_id, type: r.type, priority: r.priority,
        message: r.message, acknowledged: r.acknowledged,
        relatedRouteId: r.related_route_id,
        createdAt: new Date(r.created_at),
        expiresAt: r.expires_at ? new Date(r.expires_at) : null,
      }));

      return reply.send({ success: true, data: decisions, meta: { count: decisions.length } });
    } catch (err) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: { code: 'DB_ERROR', message: (err as Error).message } });
    }
  });

  fastify.post<{ Params: { id: string } }>('/:id/acknowledge', async (req, reply) => {
    try {
      const result = await pool.query(
        'UPDATE decisions SET acknowledged=TRUE WHERE id=$1 RETURNING *', [req.params.id]
      );
      if (!result.rows.length) {
        return reply.status(404).send({ success: false, error: { code: 'NOT_FOUND', message: 'Decision not found' } });
      }
      return reply.send({ success: true, data: result.rows[0] });
    } catch (err) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: { code: 'DB_ERROR', message: (err as Error).message } });
    }
  });
}
