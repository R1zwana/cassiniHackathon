/**
 * GET  /api/v1/alerts
 * POST /api/v1/alerts/:id/acknowledge
 */
import type { FastifyInstance } from 'fastify';
import { AlertService } from '../services/AlertService.js';

const alertService = new AlertService();

export async function alertsRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.get<{ Querystring: { status?: string; severity?: string; limit?: string } }>(
    '/',
    async (req, reply) => {
      try {
        const status = (req.query.status ?? 'active') as 'active' | 'acknowledged' | 'all';
        const limit = Math.min(100, parseInt(req.query.limit ?? '50', 10));
        const alerts = await alertService.getAlerts(status, req.query.severity, limit);
        return reply.send({
          success: true, data: alerts,
          meta: { count: alerts.length, updatedAt: new Date().toISOString() },
        });
      } catch (err) {
        fastify.log.error(err);
        return reply.status(500).send({ success: false, error: { code: 'DB_ERROR', message: (err as Error).message } });
      }
    }
  );

  fastify.post<{ Params: { id: string } }>('/:id/acknowledge', async (req, reply) => {
    try {
      const alert = await alertService.acknowledgeAlert(req.params.id);
      if (!alert) {
        return reply.status(404).send({ success: false, error: { code: 'NOT_FOUND', message: `Alert ${req.params.id} not found` } });
      }
      return reply.send({ success: true, data: alert });
    } catch (err) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: { code: 'DB_ERROR', message: (err as Error).message } });
    }
  });
}
