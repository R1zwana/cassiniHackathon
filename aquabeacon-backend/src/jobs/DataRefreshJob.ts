/**
 * DataRefreshJob — runs on interval to simulate sensor updates,
 * run the decision engine, and broadcast WebSocket events.
 */
import { pool } from '../db/pool.js';
import { DecisionEngine } from '../services/DecisionEngine.js';
import { AlertService } from '../services/AlertService.js';
import { alertBroadcaster } from '../websocket/AlertBroadcaster.js';
import { config } from '../config/index.js';
import type {
  ZoneRow, SensorReadingRow, ZoneWithReadings, SensorReading,
  RiskLevel, TrendDirection, ZoneSummary,
} from '../types/index.js';

const engine = new DecisionEngine();
const alertService = new AlertService();

// Trend state per zone (persisted in memory between refreshes)
const zoneTrendState: Record<string, { direction: 'RISING' | 'FALLING'; peakReached: boolean }> = {
  'HU-DAB-01': { direction: 'RISING', peakReached: false },
  'HU-GYR-01': { direction: 'RISING', peakReached: false },
  'HU-TIS-01': { direction: 'RISING', peakReached: false },
  'HU-BAL-01': { direction: 'FALLING', peakReached: false },
  'HU-BUD-01': { direction: 'FALLING', peakReached: false },
  'HU-DRA-01': { direction: 'FALLING', peakReached: false },
  'HU-EGE-01': { direction: 'FALLING', peakReached: false },
};

function simulateNextLevel(zoneId: string, currentLevel: number, floodThresh: number): number {
  const state = zoneTrendState[zoneId] ?? { direction: 'FALLING', peakReached: false };
  const noise = (Math.random() - 0.5) * 0.04;

  let delta = 0;
  if (state.direction === 'RISING') {
    delta = 0.04 + Math.random() * 0.06; // +0.04 to +0.10 per 5min
    if (currentLevel >= floodThresh * 1.15) {
      state.peakReached = true;
      state.direction = 'FALLING';
    }
  } else {
    delta = -(0.02 + Math.random() * 0.03); // slow decline
  }

  const next = Math.max(0.1, Math.min(9.99, currentLevel + delta + noise));
  zoneTrendState[zoneId] = state;
  return +next.toFixed(3);
}

function computeTrend(readings: SensorReading[]): { trend: TrendDirection; delta: number } {
  if (readings.length < 4) return { trend: 'STABLE', delta: 0 };
  const recent = readings.slice(-4);
  const deltaLevel = recent[recent.length - 1]!.waterLevel - recent[0]!.waterLevel;
  const deltaHours = (recent[recent.length - 1]!.recordedAt.getTime() - recent[0]!.recordedAt.getTime()) / 3_600_000;
  const rate = deltaHours > 0 ? deltaLevel / deltaHours : 0;
  const trend: TrendDirection = Math.abs(rate) < 0.01 ? 'STABLE' : rate > 0 ? 'RISING' : 'FALLING';
  return { trend, delta: +rate.toFixed(3) };
}

export async function runDataRefreshJob(): Promise<void> {
  const start = Date.now();
  let zonesUpdated = 0;

  try {
    // 1. Fetch all zones
    const zonesResult = await pool.query<ZoneRow>('SELECT * FROM zones');
    const zones = zonesResult.rows;

    const zonesWithReadings: ZoneWithReadings[] = [];

    for (const zone of zones) {
      try {
        // 2. Get recent readings
        const readingsResult = await pool.query<SensorReadingRow>(
          `SELECT id, zone_id, water_level, rainfall_mm, recorded_at, source
           FROM sensor_readings WHERE zone_id=$1 ORDER BY recorded_at DESC LIMIT 20`,
          [zone.id]
        );

        const readings: SensorReading[] = readingsResult.rows.map((r) => ({
          id: r.id, zoneId: r.zone_id, waterLevel: parseFloat(r.water_level as unknown as string),
          rainfallMm: r.rainfall_mm ? parseFloat(r.rainfall_mm as unknown as string) : null,
          recordedAt: new Date(r.recorded_at), source: r.source,
        })).reverse();

        const currentLevel = readings.length > 0
          ? readings[readings.length - 1]!.waterLevel
          : parseFloat(zone.warning_threshold_m as unknown as string) * 0.5;

        // 3. Simulate next reading
        const nextLevel = simulateNextLevel(zone.id, currentLevel, parseFloat(zone.flood_threshold_m as unknown as string));

        // 4. Insert new reading
        await pool.query(
          `INSERT INTO sensor_readings (zone_id, water_level, rainfall_mm, recorded_at, source)
           VALUES ($1, $2, $3, NOW(), 'SIMULATED')`,
          [zone.id, nextLevel, (Math.random() * 5).toFixed(2)]
        );

        const updatedReadings: SensorReading[] = [
          ...readings,
          { id: 0, zoneId: zone.id, waterLevel: nextLevel, rainfallMm: null, recordedAt: new Date(), source: 'SIMULATED' },
        ];

        const { trend, delta } = computeTrend(updatedReadings);
        const riskLevel: RiskLevel = DecisionEngine.computeRiskLevel(
          nextLevel,
          parseFloat(zone.warning_threshold_m as unknown as string),
          parseFloat(zone.flood_threshold_m as unknown as string)
        );

        // 5. Broadcast zone update if significant change
        const prevRisk = DecisionEngine.computeRiskLevel(currentLevel, parseFloat(zone.warning_threshold_m as unknown as string), parseFloat(zone.flood_threshold_m as unknown as string));
        if (prevRisk !== riskLevel || Math.abs(nextLevel - currentLevel) > 0.05) {
          const summary: ZoneSummary = {
            id: zone.id, name: zone.name, region: zone.region,
            coordinates: { lat: zone.lat, lng: zone.lng },
            polygon: zone.polygon_geojson,
            riskLevel, waterLevel: nextLevel,
            warningThreshold: parseFloat(zone.warning_threshold_m as unknown as string),
            floodThreshold: parseFloat(zone.flood_threshold_m as unknown as string),
            trend, trendDelta: delta, lastUpdated: new Date().toISOString(),
            sensorId: zone.sensor_id,
          };
          alertBroadcaster.broadcastZoneUpdate(summary);
          zonesUpdated++;
        }

        zonesWithReadings.push({
          ...zone,
          lat: zone.lat, lng: zone.lng,
          warning_threshold_m: parseFloat(zone.warning_threshold_m as unknown as string),
          flood_threshold_m: parseFloat(zone.flood_threshold_m as unknown as string),
          polygon_geojson: zone.polygon_geojson,
          readings: updatedReadings,
          currentLevel: nextLevel,
          riskLevel, trend, trendDelta: delta,
        });
      } catch (zoneErr) {
        console.error(`[DataRefresh] Zone ${zone.id} error:`, (zoneErr as Error).message);
      }
    }

    // 6. Run decision engine
    const decisions = await engine.analyze(zonesWithReadings);
    let newDecisions = 0;
    let newAlerts = 0;

    for (const decision of decisions) {
      try {
        // Dedup: skip if identical decision in last 30 min
        const existing = await pool.query(
          `SELECT id FROM decisions WHERE zone_id=$1 AND type=$2 AND priority=$3
           AND created_at > NOW() - INTERVAL '30 minutes'`,
          [decision.zoneId, decision.type, decision.priority]
        );
        if (existing.rows.length > 0) continue;

        // Persist decision
        const res = await pool.query(
          `INSERT INTO decisions (zone_id, type, priority, message, related_route_id, expires_at)
           VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
          [decision.zoneId, decision.type, decision.priority, decision.message, decision.relatedRouteId, decision.expiresAt]
        );
        decision.id = res.rows[0].id as string;
        alertBroadcaster.broadcastDecision(decision);
        newDecisions++;

        // Create alert for CRITICAL decisions
        if (decision.priority === 'CRITICAL') {
          await alertService.createAlert({
            zoneId: decision.zoneId,
            severity: 'CRITICAL',
            type: decision.type,
            message: decision.message,
          });
          newAlerts++;
        }
      } catch (decErr) {
        console.error('[DataRefresh] Decision persist error:', (decErr as Error).message);
      }
    }

    alertBroadcaster.broadcastDataRefreshComplete(zonesUpdated);
    const duration = Date.now() - start;
    console.info(`[DataRefresh] zones=${zonesUpdated} decisions=${newDecisions} alerts=${newAlerts} duration=${duration}ms`);
  } catch (err) {
    console.error('[DataRefresh] Job failed:', (err as Error).message);
  }
}

export function startDataRefreshJob(): NodeJS.Timeout {
  console.info(`[DataRefresh] Starting job every ${config.dataRefreshIntervalMs}ms`);
  return setInterval(() => {
    runDataRefreshJob().catch((err: Error) => console.error('[DataRefresh] Unhandled error:', err.message));
  }, config.dataRefreshIntervalMs);
}
