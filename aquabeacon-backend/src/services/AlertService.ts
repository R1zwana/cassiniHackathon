/**
 * AlertService — Creates, persists, and broadcasts alerts.
 */
import { pool } from '../db/pool.js';
import { alertBroadcaster } from '../websocket/AlertBroadcaster.js';
import type { Alert, AlertSeverity, DecisionType } from '../types/index.js';

export class AlertService {
  async createAlert(opts: {
    zoneId: string;
    severity: AlertSeverity;
    type: DecisionType;
    message: string;
  }): Promise<Alert> {
    try {
      const result = await pool.query<{
        id: string; zone_id: string; severity: AlertSeverity; type: DecisionType;
        message: string; acknowledged: boolean; acknowledged_at: string | null; created_at: string;
      }>(
        `INSERT INTO alerts (zone_id, severity, type, message)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [opts.zoneId, opts.severity, opts.type, opts.message]
      );
      const row = result.rows[0]!;
      const alert: Alert = {
        id: row.id, zoneId: row.zone_id, severity: row.severity, type: row.type,
        message: row.message, acknowledged: row.acknowledged,
        acknowledgedAt: row.acknowledged_at ? new Date(row.acknowledged_at) : null,
        createdAt: new Date(row.created_at),
      };
      alertBroadcaster.broadcastAlert(alert);
      return alert;
    } catch (err) {
      throw new Error(`AlertService.createAlert failed: ${(err as Error).message}`);
    }
  }

  async acknowledgeAlert(id: string): Promise<Alert | null> {
    try {
      const result = await pool.query<{
        id: string; zone_id: string; severity: AlertSeverity; type: DecisionType;
        message: string; acknowledged: boolean; acknowledged_at: string; created_at: string;
      }>(
        `UPDATE alerts SET acknowledged=TRUE, acknowledged_at=NOW()
         WHERE id=$1 RETURNING *`,
        [id]
      );
      if (!result.rows.length) return null;
      const row = result.rows[0]!;
      const alert: Alert = {
        id: row.id, zoneId: row.zone_id, severity: row.severity, type: row.type,
        message: row.message, acknowledged: row.acknowledged,
        acknowledgedAt: new Date(row.acknowledged_at),
        createdAt: new Date(row.created_at),
      };
      alertBroadcaster.broadcastAlertAcknowledged(id);
      return alert;
    } catch (err) {
      throw new Error(`AlertService.acknowledgeAlert failed: ${(err as Error).message}`);
    }
  }

  async getAlerts(status: 'active' | 'acknowledged' | 'all', severity?: string, limit = 50): Promise<Alert[]> {
    try {
      const conditions: string[] = [];
      const params: unknown[] = [];
      let p = 1;
      if (status === 'active') { conditions.push(`acknowledged=FALSE`); }
      else if (status === 'acknowledged') { conditions.push(`acknowledged=TRUE`); }
      if (severity) { conditions.push(`severity=$${p++}`); params.push(severity); }
      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
      params.push(limit);
      const result = await pool.query(
        `SELECT * FROM alerts ${where} ORDER BY
         CASE severity WHEN 'CRITICAL' THEN 1 WHEN 'HIGH' THEN 2 ELSE 3 END,
         created_at DESC LIMIT $${p}`,
        params
      );
      return result.rows.map((row) => ({
        id: row.id, zoneId: row.zone_id, severity: row.severity, type: row.type,
        message: row.message, acknowledged: row.acknowledged,
        acknowledgedAt: row.acknowledged_at ? new Date(row.acknowledged_at) : null,
        createdAt: new Date(row.created_at),
      }));
    } catch (err) {
      throw new Error(`AlertService.getAlerts failed: ${(err as Error).message}`);
    }
  }
}
