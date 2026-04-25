/**
 * DecisionEngine
 *
 * Core rule engine that analyzes zone sensor readings and generates
 * actionable decisions for emergency operators.
 *
 * Rules are deterministic and fully auditable — every decision carries
 * a human-readable reason traceable to specific sensor readings.
 *
 * Upstream/downstream dependency graph (Hungarian river system):
 *   HU-DAB-01 (Danube Bend) → HU-BUD-01 (Budapest) [6-12h propagation]
 *   HU-TIS-01 (Tisza North) → HU-EGE-01 (Eger Valley) [3-6h]
 *   HU-GYR-01 (Győr Basin)  → HU-DRA-01 (Dráva)      [no direct link]
 */

import type {
  Decision,
  DecisionType,
  DecisionPriority,
  RiskLevel,
  SensorReading,
  Zone,
  ZoneWithReadings,
} from '../types/index.js';

interface UpstreamRelation {
  upstreamId: string;
  downstreamId: string;
  propagationHours: number;
}

const UPSTREAM_RELATIONS: UpstreamRelation[] = [
  { upstreamId: 'HU-DAB-01', downstreamId: 'HU-BUD-01', propagationHours: 9 },
  { upstreamId: 'HU-TIS-01', downstreamId: 'HU-EGE-01', propagationHours: 4 },
];

// Route assignments by zone
const ZONE_ROUTE_MAP: Record<string, string> = {
  'HU-DAB-01': 'ROUTE-B',
  'HU-BUD-01': 'ROUTE-A',
  'HU-GYR-01': 'ROUTE-A',
  'HU-TIS-01': 'ROUTE-A',
};

function generateId(): string {
  return `dec-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export class DecisionEngine {
  /**
   * Main entry point. Analyzes all zones and returns new Decision objects.
   * @param zones Array of zones enriched with recent readings
   */
  async analyze(zones: ZoneWithReadings[]): Promise<Decision[]> {
    const decisions: Decision[] = [];

    for (const zone of zones) {
      const decision = this.evaluateZone(zone);
      if (decision) decisions.push(decision);
    }

    const cascadeDecisions = this.analyzeCascadeRisk(zones);
    decisions.push(...cascadeDecisions);

    return decisions;
  }

  /**
   * Per-zone decision logic based on water level vs thresholds and trend.
   *
   * Decision matrix:
   * - Level >= flood_threshold AND trend rising > 0.1 m/h  → EVACUATE CRITICAL
   * - Level >= flood_threshold AND trend stable/falling     → EVACUATE HIGH
   * - Level >= warning_threshold AND trend rising           → MONITOR HIGH
   * - Level >= warning_threshold * 0.85 AND forecast risk  → MONITOR MEDIUM
   * - Level < warning_threshold * 0.70                     → no decision
   */
  evaluateZone(zone: ZoneWithReadings): Decision | null {
    const { currentLevel, trend, trendDelta } = zone;
    const { warning_threshold_m: warnThresh, flood_threshold_m: floodThresh } = zone;

    const excessAboveFlood = +(currentLevel - floodThresh).toFixed(3);
    const excessAboveWarn = +(currentLevel - warnThresh).toFixed(3);
    const etaHours = this.estimateTimeToThreshold(zone.readings, floodThresh);

    // ── EVACUATE CRITICAL: above flood AND actively rising ──────────────────
    if (currentLevel >= floodThresh && trendDelta > 0.1) {
      return this.makeDecision({
        zoneId: zone.id,
        type: 'EVACUATE',
        priority: 'CRITICAL',
        message:
          `Immediate evacuation — ${zone.name} at ${currentLevel.toFixed(2)}m, ` +
          `rising +${trendDelta.toFixed(2)} m/h. Flood threshold exceeded by ${excessAboveFlood.toFixed(2)}m.`,
        relatedRouteId: ZONE_ROUTE_MAP[zone.id] ?? null,
        expiresHours: 6,
      });
    }

    // ── EVACUATE HIGH: above flood AND stable/declining ─────────────────────
    if (currentLevel >= floodThresh) {
      return this.makeDecision({
        zoneId: zone.id,
        type: 'EVACUATE',
        priority: 'HIGH',
        message:
          `Evacuation recommended — ${zone.name} above flood threshold. ` +
          `Level holding at ${currentLevel.toFixed(2)}m (+${excessAboveFlood.toFixed(2)}m excess).`,
        relatedRouteId: ZONE_ROUTE_MAP[zone.id] ?? null,
        expiresHours: 12,
      });
    }

    // ── MONITOR HIGH: above warning AND rising ───────────────────────────────
    if (currentLevel >= warnThresh && trend === 'RISING') {
      const etaStr = isFinite(etaHours)
        ? `Flood stage in ~${etaHours.toFixed(1)}h at current rate.`
        : 'Rate slowing — monitor closely.';
      return this.makeDecision({
        zoneId: zone.id,
        type: 'MONITOR',
        priority: 'HIGH',
        message:
          `Warning threshold exceeded at ${currentLevel.toFixed(2)}m (+${excessAboveWarn.toFixed(2)}m). ` +
          etaStr,
        relatedRouteId: null,
        expiresHours: 6,
      });
    }

    // ── MONITOR MEDIUM: approaching warning threshold ────────────────────────
    if (currentLevel >= warnThresh * 0.85 && trend === 'RISING') {
      return this.makeDecision({
        zoneId: zone.id,
        type: 'MONITOR',
        priority: 'MEDIUM',
        message:
          `Pre-emptive alert — ${zone.name} at ${currentLevel.toFixed(2)}m, ` +
          `approaching warning threshold (${warnThresh.toFixed(2)}m). ` +
          `Estimated breach in ~${etaHours.toFixed(1)}h.`,
        relatedRouteId: null,
        expiresHours: 24,
      });
    }

    // Below threshold — suppress noise
    return null;
  }

  /**
   * Linear regression on last N readings to estimate hours until threshold breach.
   * @returns Hours to threshold, or Infinity if trend is flat/falling
   */
  estimateTimeToThreshold(readings: SensorReading[], threshold: number): number {
    const recent = readings.slice(-6);
    if (recent.length < 2) return Infinity;

    const n = recent.length;
    const times = recent.map((r) => r.recordedAt.getTime());
    const levels = recent.map((r) => r.waterLevel);

    const tMin = times[0]!;
    const tNorm = times.map((t) => (t - tMin) / 3_600_000); // hours

    // Least-squares slope
    const sumX = tNorm.reduce((a, b) => a + b, 0);
    const sumY = levels.reduce((a, b) => a + b, 0);
    const sumXY = tNorm.reduce((s, x, i) => s + x * (levels[i] ?? 0), 0);
    const sumXX = tNorm.reduce((s, x) => s + x * x, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    if (slope <= 0) return Infinity;

    const currentLevel = levels[levels.length - 1] ?? 0;
    if (currentLevel >= threshold) return 0;

    return (threshold - currentLevel) / slope;
  }

  /**
   * Cascade risk analysis based on upstream/downstream river topology.
   * If an upstream zone is CRITICAL, downstream zones are automatically elevated
   * to MONITOR HIGH even if their current level is below warning.
   */
  analyzeCascadeRisk(zones: ZoneWithReadings[]): Decision[] {
    const cascadeDecisions: Decision[] = [];
    const zoneMap = new Map(zones.map((z) => [z.id, z]));

    for (const rel of UPSTREAM_RELATIONS) {
      const upstream = zoneMap.get(rel.upstreamId);
      const downstream = zoneMap.get(rel.downstreamId);
      if (!upstream || !downstream) continue;

      // Only cascade when upstream is CRITICAL or HIGH
      if (upstream.riskLevel !== 'CRITICAL' && upstream.riskLevel !== 'HIGH') continue;

      // Don't cascade if downstream is already CRITICAL or HIGH
      if (downstream.riskLevel === 'CRITICAL' || downstream.riskLevel === 'HIGH') continue;

      cascadeDecisions.push(
        this.makeDecision({
          zoneId: downstream.id,
          type: 'MONITOR',
          priority: 'HIGH',
          message:
            `CASCADE RISK — Upstream zone ${upstream.name} is ${upstream.riskLevel}. ` +
            `Flood wave expected at ${downstream.name} in ~${rel.propagationHours}h. ` +
            `Current level: ${downstream.currentLevel.toFixed(2)}m. Pre-position resources.`,
          relatedRouteId: ZONE_ROUTE_MAP[downstream.id] ?? null,
          expiresHours: rel.propagationHours + 3,
        })
      );
    }

    return cascadeDecisions;
  }

  /**
   * Determines which evacuation route to recommend for a zone.
   */
  selectEvacuationRoute(
    zone: Zone
  ): string | null {
    return ZONE_ROUTE_MAP[zone.id] ?? null;
  }

  /**
   * Compute risk level from current level vs thresholds.
   */
  static computeRiskLevel(
    waterLevel: number,
    warningThreshold: number,
    floodThreshold: number
  ): RiskLevel {
    if (waterLevel >= floodThreshold) return 'CRITICAL';
    if (waterLevel >= floodThreshold * 0.95) return 'HIGH';
    if (waterLevel >= warningThreshold) return 'MEDIUM';
    if (waterLevel >= warningThreshold * 0.80) return 'LOW';
    return 'SAFE';
  }

  private makeDecision(opts: {
    zoneId: string;
    type: DecisionType;
    priority: DecisionPriority;
    message: string;
    relatedRouteId: string | null;
    expiresHours: number;
  }): Decision {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + opts.expiresHours * 3_600_000);
    return {
      id: generateId(),
      zoneId: opts.zoneId,
      type: opts.type,
      priority: opts.priority,
      message: opts.message,
      acknowledged: false,
      relatedRouteId: opts.relatedRouteId,
      createdAt: now,
      expiresAt,
    };
  }
}
