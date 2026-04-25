/**
 * GET   /api/v1/copernicus/flood-extent
 */
import type { FastifyInstance } from 'fastify';
import { CopernicusService } from '../services/CopernicusService.js';

const copernicusService = new CopernicusService();

export async function copernicusRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.get<{ Querystring: { activation?: string } }>('/flood-extent', async (req, reply) => {
    try {
      const activationId = req.query.activation ?? 'EMSR759';
      const geojson = await copernicusService.fetchCEMSFloodExtent(activationId);

      return reply
        .header('Cache-Control', 'public, max-age=86400')
        .send({
          success: true,
          data: geojson,
          meta: {
            activationId,
            event: 'Danube Flood Hungary-Austria-Slovakia',
            date: '2024-09-16',
            satellite: 'Sentinel-1 SAR',
            source: 'Copernicus EMS',
            fetchedAt: new Date().toISOString(),
          },
        });
    } catch (err) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: { code: 'COPERNICUS_ERROR', message: (err as Error).message } });
    }
  });
}
