/**
 * GET /api/v1/zones/:id/forecast
 */
import type { FastifyInstance } from 'fastify';
import { ForecastService } from '../services/ForecastService.js';

const forecastService = new ForecastService();

export async function forecastRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.get<{ Params: { id: string } }>('/:id/forecast', async (req, reply) => {
    try {
      const forecast = await forecastService.getForecast(req.params.id);
      return reply.send({
        success: true,
        data: forecast,
        meta: { source: 'EFAS/SYNTHETIC', updatedAt: new Date().toISOString() },
      });
    } catch (err) {
      fastify.log.error(err);
      const msg = (err as Error).message;
      const status = msg.includes('not found') ? 404 : 500;
      return reply.status(status).send({
        success: false,
        error: { code: status === 404 ? 'NOT_FOUND' : 'FORECAST_ERROR', message: msg },
      });
    }
  });
}
