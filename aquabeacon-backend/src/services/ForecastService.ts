/**
 * ForecastService — wraps CopernicusService with zone metadata and peak analysis.
 */
import { pool } from '../db/pool.js';
import { CopernicusService } from './CopernicusService.js';
import type { ZoneForecast } from '../types/index.js';

const copernicusService = new CopernicusService();

export class ForecastService {
  async getForecast(zoneId: string): Promise<ZoneForecast> {
    try {
      const zoneRes = await pool.query(
        'SELECT name, flood_threshold_m FROM zones WHERE id=$1', [zoneId]
      );
      if (!zoneRes.rows.length) throw new Error(`Zone ${zoneId} not found`);

      const points = await copernicusService.fetchEFASForecast(zoneId);
      const peakPoint = points.reduce((max, p) => p.predictedLevel > max.predictedLevel ? p : max, points[0]!);
      const thresholdBreachProbability = points.reduce(
        (max, p) => Math.max(max, p.floodProbability), 0
      );

      return {
        zoneId,
        generatedAt: new Date().toISOString(),
        source: 'SYNTHETIC',
        points,
        peakLevel: peakPoint.predictedLevel,
        peakTimestamp: peakPoint.timestamp,
        thresholdBreachProbability: +thresholdBreachProbability.toFixed(3),
      };
    } catch (err) {
      throw new Error(`ForecastService.getForecast failed: ${(err as Error).message}`);
    }
  }
}
