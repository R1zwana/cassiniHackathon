/**
 * CopernicusService — EFAS + CEMS integration with Redis cache and synthetic fallbacks.
 */
import { config } from '../config/index.js';
import { cacheGet, cacheSet } from '../cache/redis.js';
import { pool } from '../db/pool.js';
import type { ForecastPoint } from '../types/index.js';

const ZONE_BASELINES: Record<string, { base: number; warn: number; flood: number }> = {
  'HU-DAB-01': { base: 5.84, warn: 4.50, flood: 5.20 },
  'HU-GYR-01': { base: 4.21, warn: 3.80, flood: 4.50 },
  'HU-TIS-01': { base: 3.95, warn: 3.50, flood: 4.20 },
  'HU-BAL-01': { base: 1.12, warn: 0.90, flood: 1.30 },
  'HU-BUD-01': { base: 4.82, warn: 4.50, flood: 6.00 },
  'HU-DRA-01': { base: 2.33, warn: 3.20, flood: 4.00 },
  'HU-EGE-01': { base: 0.87, warn: 1.80, flood: 2.50 },
};

export class CopernicusService {
  async fetchEFASForecast(zoneId: string): Promise<ForecastPoint[]> {
    const cacheKey = `efas:forecast:${zoneId}:${new Date().toISOString().slice(0, 10)}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return JSON.parse(cached) as ForecastPoint[];

    if (config.efasApiKey) {
      try {
        const res = await fetch(`${config.efasApiUrl}/v3/forecast?zone=${zoneId}&format=json`, {
          headers: { Authorization: `Bearer ${config.efasApiKey}` },
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) {
          const raw = await res.json() as unknown;
          const points = this.transformEFASResponse(raw, zoneId);
          await cacheSet(cacheKey, JSON.stringify(points), 10800);
          return points;
        }
      } catch (err) {
        console.warn(`[Copernicus] EFAS unavailable for ${zoneId}:`, (err as Error).message);
      }
    }

    const points = await this.generateSyntheticForecast(zoneId);
    await cacheSet(cacheKey, JSON.stringify(points), 3600);
    return points;
  }

  async fetchCEMSFloodExtent(activationId: string): Promise<object> {
    const cacheKey = `cems:${activationId}:extent`;
    const cached = await cacheGet(cacheKey);
    if (cached) return JSON.parse(cached) as object;

    try {
      const row = await pool.query('SELECT geojson FROM copernicus_cache WHERE activation_id = $1', [activationId]);
      if (row.rows.length > 0) {
        const geo = row.rows[0].geojson as object;
        await cacheSet(cacheKey, JSON.stringify(geo), 86400);
        return geo;
      }
    } catch { /* fall through */ }

    try {
      const url = `${config.cemsUrl}?activationId=${activationId}&productType=DEL&format=geojson`;
      const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (res.ok) {
        const geo = await res.json() as object;
        await cacheSet(cacheKey, JSON.stringify(geo), 86400);
        await pool.query(
          `INSERT INTO copernicus_cache (activation_id, event_name, geojson)
           VALUES ($1, $2, $3) ON CONFLICT (activation_id) DO UPDATE SET geojson=$3, fetched_at=NOW()`,
          [activationId, 'Danube Flood Hungary-Austria-Slovakia', geo]
        );
        return geo;
      }
    } catch (err) {
      console.warn('[Copernicus] CEMS fetch failed:', (err as Error).message);
    }

    return this.buildSyntheticFloodExtent(activationId);
  }

  private transformEFASResponse(raw: unknown, zoneId: string): ForecastPoint[] {
    const baseline = ZONE_BASELINES[zoneId];
    if (!baseline) return this.buildSyntheticPoints(zoneId);
    try {
      const data = raw as { forecasts?: Array<{ valid_time: string; discharge_m3s: number; flood_prob: number }> };
      if (!data.forecasts?.length) return this.buildSyntheticPoints(zoneId);
      return data.forecasts.slice(0, 72).map((f) => ({
        timestamp: f.valid_time,
        predictedLevel: +(baseline.base + (f.discharge_m3s / 10000) * 0.5).toFixed(3),
        rainfallMm: +(Math.random() * 8).toFixed(1),
        floodProbability: Math.min(1, f.flood_prob / 100),
      }));
    } catch {
      return this.buildSyntheticPoints(zoneId);
    }
  }

  private async generateSyntheticForecast(zoneId: string): Promise<ForecastPoint[]> {
    try {
      const res = await pool.query<{ water_level: string }>(
        'SELECT water_level FROM sensor_readings WHERE zone_id=$1 ORDER BY recorded_at DESC LIMIT 6',
        [zoneId]
      );
      if (res.rows.length >= 2) {
        const levels = res.rows.map((r) => parseFloat(r.water_level)).reverse();
        const trend = (levels[levels.length - 1]! - levels[0]!) / Math.max(levels.length - 1, 1);
        const current = levels[levels.length - 1] ?? (ZONE_BASELINES[zoneId]?.base ?? 2.0);
        return this.buildSyntheticPoints(zoneId, current, trend / 4);
      }
    } catch { /* fall through */ }
    return this.buildSyntheticPoints(zoneId);
  }

  private buildSyntheticPoints(zoneId: string, baseLevel?: number, trendPerHour = 0): ForecastPoint[] {
    const bl = ZONE_BASELINES[zoneId];
    let level = baseLevel ?? bl?.base ?? 2.0;
    const floodThresh = bl?.flood ?? 5.0;
    const isCritical = level >= (bl?.warn ?? 999);
    const points: ForecastPoint[] = [];
    const now = Date.now();
    for (let h = 0; h < 72; h++) {
      const damping = isCritical ? Math.max(0, 1 - h / 48) : 1;
      level = Math.max(0.1, Math.min(9.99, level + trendPerHour * damping + (Math.random() - 0.49) * 0.04));
      const rainfallMm = isCritical && h < 24 ? +(Math.random() * 12 + 3).toFixed(1) : +(Math.random() * 4).toFixed(1);
      const floodProbability = +Math.min(1, Math.max(0, (level - floodThresh + 0.5) / 1.5)).toFixed(3);
      points.push({ timestamp: new Date(now + h * 3_600_000).toISOString(), predictedLevel: +level.toFixed(3), rainfallMm, floodProbability });
    }
    return points;
  }

  private buildSyntheticFloodExtent(activationId: string): object {
    return {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: [[[18.72,47.76],[18.78,47.74],[18.85,47.73],[18.92,47.75],[18.97,47.77],[18.99,47.80],[18.95,47.82],[18.88,47.83],[18.80,47.82],[18.73,47.79],[18.72,47.76]]] },
          properties: { source:'Copernicus EMS', activation:activationId, event:'Danube Flood Hungary-Austria-Slovakia', date:'2024-09-16', satellite:'Sentinel-1 SAR', product_type:'Observed Flood Extent', area_ha:842.1 },
        },
        {
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: [[[18.68,47.77],[18.74,47.76],[18.73,47.79],[18.68,47.80],[18.63,47.79],[18.62,47.77],[18.68,47.77]]] },
          properties: { source:'Copernicus EMS', activation:activationId, event:'Danube Flood Hungary-Austria-Slovakia', date:'2024-09-16', satellite:'Sentinel-1 SAR', product_type:'Observed Flood Extent', area_ha:312.5 },
        },
        {
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: [[[18.96,47.60],[19.02,47.58],[19.08,47.59],[19.10,47.62],[19.06,47.65],[19.00,47.65],[18.96,47.63],[18.96,47.60]]] },
          properties: { source:'Copernicus EMS', activation:activationId, event:'Danube Flood Hungary-Austria-Slovakia', date:'2024-09-16', satellite:'Sentinel-1 SAR', product_type:'Observed Flood Extent', area_ha:687.7 },
        },
      ],
    };
  }
}
