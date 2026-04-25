/**
 * WebSocket Alert Broadcaster
 *
 * Maintains the registry of connected WebSocket clients.
 * Provides typed broadcast methods for all WsMessage types.
 */

import type { WebSocket } from '@fastify/websocket';
import type {
  WsMessage,
  Alert,
  ZoneSummary,
  Decision,
  RouteStatus,
} from '../types/index.js';

export class AlertBroadcaster {
  private readonly clients = new Set<WebSocket>();

  /**
   * Register a new client connection. Sends CONNECTED message immediately.
   */
  addClient(ws: WebSocket): void {
    this.clients.add(ws);
    this.sendTo(ws, {
      type: 'CONNECTED',
      clientId: `client-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      serverTime: new Date().toISOString(),
    });

    ws.on('close', () => {
      this.clients.delete(ws);
    });

    ws.on('error', () => {
      this.clients.delete(ws);
    });
  }

  /**
   * Broadcast a message to all connected clients.
   */
  broadcast(message: WsMessage): void {
    const payload = JSON.stringify(message);
    for (const client of this.clients) {
      if (client.readyState === 1 /* OPEN */) {
        try {
          client.send(payload);
        } catch {
          this.clients.delete(client);
        }
      }
    }
  }

  broadcastAlert(alert: Alert): void {
    this.broadcast({ type: 'ALERT_NEW', alert });
  }

  broadcastAlertAcknowledged(alertId: string): void {
    this.broadcast({ type: 'ALERT_ACKNOWLEDGED', alertId });
  }

  broadcastZoneUpdate(zone: ZoneSummary): void {
    this.broadcast({ type: 'ZONE_UPDATE', zone });
  }

  broadcastDecision(decision: Decision): void {
    this.broadcast({ type: 'DECISION_NEW', decision });
  }

  broadcastRouteStatusChanged(routeId: string, status: RouteStatus): void {
    this.broadcast({ type: 'ROUTE_STATUS_CHANGED', routeId, status });
  }

  broadcastDataRefreshComplete(zonesUpdated: number): void {
    this.broadcast({
      type: 'DATA_REFRESH_COMPLETE',
      zonesUpdated,
      timestamp: new Date().toISOString(),
    });
  }

  sendHeartbeat(): void {
    this.broadcast({ type: 'HEARTBEAT', serverTime: new Date().toISOString() });
  }

  private sendTo(ws: WebSocket, message: WsMessage): void {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(message));
    }
  }

  get connectedCount(): number {
    return this.clients.size;
  }
}

// Singleton instance shared across the application
export const alertBroadcaster = new AlertBroadcaster();
