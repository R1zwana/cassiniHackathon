/**
 * AquaBeacon App Factory
 * Registers all plugins, routes, WebSocket handler, and error handler.
 * Exported as factory for testability (no side effects at import time).
 */
import Fastify from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import { config } from './config/index.js';
import { alertBroadcaster } from './websocket/AlertBroadcaster.js';
import { zonesRoutes } from './routes/zones.js';
import { timeseriesRoutes } from './routes/timeseries.js';
import { forecastRoutes } from './routes/forecast.js';
import { alertsRoutes } from './routes/alerts.js';
import { decisionsRoutes } from './routes/decisions.js';
import { copernicusRoutes } from './routes/copernicus.js';
import { routesRoutes } from './routes/routes.js';
import type { WsClientMessage } from './types/index.js';

export function buildApp() {
  const app = Fastify({
    logger: {
      level: config.nodeEnv === 'development' ? 'info' : 'warn',
      transport: config.nodeEnv === 'development'
        ? { target: 'pino-pretty', options: { colorize: true } }
        : undefined,
    },
  });

  // ── CORS ────────────────────────────────────────────────────────────────────
  app.register(cors, {
    origin: config.corsOrigin,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  });

  // ── WebSocket ───────────────────────────────────────────────────────────────
  app.register(websocket);

  app.register(async (wsApp) => {
    wsApp.get('/ws', { websocket: true }, (socket) => {
      alertBroadcaster.addClient(socket);

      socket.on('message', (raw: any) => {
        try {
          const msg = JSON.parse(raw.toString()) as WsClientMessage;
          if (msg.type === 'PING') {
            socket.send(JSON.stringify({ type: 'HEARTBEAT', serverTime: new Date().toISOString() }));
          }
        } catch {
          // ignore malformed messages
        }
      });
    });
  });

  // ── Routes ──────────────────────────────────────────────────────────────────
  app.register(zonesRoutes, { prefix: '/api/v1/zones' });
  app.register(timeseriesRoutes, { prefix: '/api/v1/zones' });
  app.register(forecastRoutes, { prefix: '/api/v1/zones' });
  app.register(alertsRoutes, { prefix: '/api/v1/alerts' });
  app.register(decisionsRoutes, { prefix: '/api/v1/decisions' });
  app.register(copernicusRoutes, { prefix: '/api/v1/copernicus' });
  app.register(routesRoutes, { prefix: '/api/v1/routes' });

  // ── Health check ─────────────────────────────────────────────────────────────
  app.get('/health', async () => ({
    status: 'ok', service: 'AquaBeacon API', version: '1.0.0',
    timestamp: new Date().toISOString(),
  }));

  // ── Error Handler ─────────────────────────────────────────────────────────────
  app.setErrorHandler((error: any, request, reply) => {
    request.log.error(error);
    if (error.validation) {
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details: error.validation },
      });
    }
    const message = config.nodeEnv === 'production' ? 'An unexpected error occurred' : error.message;
    return reply.status(500).send({
      success: false,
      error: { code: 'INTERNAL_ERROR', message },
    });
  });

  return app;
}
