/**
 * DecisionEngine Tests
 * Run with: npm test
 */
import { describe, it, expect } from 'vitest';
import { DecisionEngine } from '../src/services/DecisionEngine.js';
import type { ZoneWithReadings, SensorReading } from '../src/types/index.js';

const engine = new DecisionEngine();

function makeReadings(levels: number[], hoursBack = 1): SensorReading[] {
  const now = Date.now();
  return levels.map((level, i) => ({
    id: i,
    zoneId: 'HU-TEST-01',
    waterLevel: level,
    rainfallMm: null,
    recordedAt: new Date(now - (levels.length - 1 - i) * (hoursBack * 3600000 / levels.length)),
    source: 'SENSOR' as const,
  }));
}

function makeZone(overrides: Partial<ZoneWithReadings> = {}): ZoneWithReadings {
  const base: ZoneWithReadings = {
    id: 'HU-TEST-01',
    name: 'Test Zone',
    region: 'Test Region',
    lat: 47.5, lng: 19.0,
    polygon_geojson: null,
    warning_threshold_m: 4.0,
    flood_threshold_m: 5.0,
    sensor_id: 'SEN-TEST-001',
    readings: makeReadings([3.5, 3.6, 3.7, 3.8, 3.9, 4.0]),
    currentLevel: 4.0,
    riskLevel: 'MEDIUM',
    trend: 'RISING',
    trendDelta: 0.1,
  };
  return { ...base, ...overrides };
}

describe('DecisionEngine', () => {
  describe('evaluateZone', () => {
    it('generates EVACUATE CRITICAL when level exceeds flood threshold and rising > 0.1 m/h', () => {
      const zone = makeZone({
        currentLevel: 5.84,
        trendDelta: 0.12,
        trend: 'RISING',
        readings: makeReadings([5.40, 5.52, 5.64, 5.72, 5.80, 5.84]),
      });
      const decision = engine.evaluateZone(zone);
      expect(decision).not.toBeNull();
      expect(decision!.type).toBe('EVACUATE');
      expect(decision!.priority).toBe('CRITICAL');
      expect(decision!.message).toContain('Immediate evacuation');
      expect(decision!.message).toContain('5.84m');
    });

    it('generates EVACUATE HIGH when level exceeds flood threshold but stable', () => {
      const zone = makeZone({
        currentLevel: 5.10,
        trendDelta: 0.02,
        trend: 'STABLE',
        readings: makeReadings([5.08, 5.09, 5.10, 5.10, 5.10, 5.10]),
      });
      const decision = engine.evaluateZone(zone);
      expect(decision).not.toBeNull();
      expect(decision!.type).toBe('EVACUATE');
      expect(decision!.priority).toBe('HIGH');
      expect(decision!.message).toContain('Evacuation recommended');
    });

    it('generates MONITOR HIGH when approaching flood threshold with rising trend', () => {
      const zone = makeZone({
        currentLevel: 4.21,
        trendDelta: 0.08,
        trend: 'RISING',
        readings: makeReadings([3.90, 4.00, 4.08, 4.12, 4.17, 4.21]),
      });
      const decision = engine.evaluateZone(zone);
      expect(decision).not.toBeNull();
      expect(decision!.type).toBe('MONITOR');
      expect(decision!.priority).toBe('HIGH');
      expect(decision!.message).toContain('Warning threshold exceeded');
    });

    it('generates no decision when level is well below warning threshold', () => {
      const zone = makeZone({
        currentLevel: 2.50,
        trendDelta: 0.01,
        trend: 'STABLE',
        readings: makeReadings([2.48, 2.49, 2.50, 2.50, 2.50, 2.50]),
      });
      const decision = engine.evaluateZone(zone);
      expect(decision).toBeNull();
    });

    it('includes accurate time-to-threshold estimate in MONITOR HIGH message', () => {
      // Rising 0.1 m/h from 4.2m to flood at 5.0m = ~8h
      const readings = makeReadings([3.80, 3.90, 4.00, 4.08, 4.15, 4.20], 6);
      const zone = makeZone({ currentLevel: 4.20, trendDelta: 0.07, trend: 'RISING', readings });
      const decision = engine.evaluateZone(zone);
      expect(decision).not.toBeNull();
      // Should mention hours estimate
      expect(decision!.message).toMatch(/\d+(\.\d+)?h/);
    });
  });

  describe('analyzeCascadeRisk', () => {
    it('elevates Budapest risk when Danube Bend is CRITICAL', async () => {
      const zones: ZoneWithReadings[] = [
        makeZone({
          id: 'HU-DAB-01', name: 'Danube Bend Sector',
          currentLevel: 5.84, riskLevel: 'CRITICAL', trend: 'RISING', trendDelta: 0.12,
          warning_threshold_m: 4.50, flood_threshold_m: 5.20,
        }),
        makeZone({
          id: 'HU-BUD-01', name: 'Budapest Floodplain',
          currentLevel: 4.82, riskLevel: 'MEDIUM', trend: 'STABLE', trendDelta: 0.01,
          warning_threshold_m: 4.50, flood_threshold_m: 6.00,
        }),
      ];
      const decisions = engine.analyzeCascadeRisk(zones);
      const budapestDecision = decisions.find((d) => d.zoneId === 'HU-BUD-01');
      expect(budapestDecision).toBeDefined();
      expect(budapestDecision!.priority).toBe('HIGH');
      expect(budapestDecision!.message).toContain('CASCADE RISK');
      expect(budapestDecision!.message).toContain('Danube Bend');
    });

    it('does not cascade when upstream zone is only MEDIUM risk', () => {
      const zones: ZoneWithReadings[] = [
        makeZone({
          id: 'HU-DAB-01', riskLevel: 'MEDIUM',
          currentLevel: 4.30, warning_threshold_m: 4.50, flood_threshold_m: 5.20,
        }),
        makeZone({
          id: 'HU-BUD-01', riskLevel: 'SAFE',
          currentLevel: 3.00, warning_threshold_m: 4.50, flood_threshold_m: 6.00,
        }),
      ];
      const decisions = engine.analyzeCascadeRisk(zones);
      const budapestDecision = decisions.find((d) => d.zoneId === 'HU-BUD-01');
      expect(budapestDecision).toBeUndefined();
    });
  });

  describe('estimateTimeToThreshold', () => {
    it('returns correct hours for linear rising trend', () => {
      // Rising 0.1m per hour reading, current 4.5m, threshold 5.0m → ~5h
      const readings = makeReadings([4.00, 4.10, 4.20, 4.30, 4.40, 4.50], 5);
      const eta = engine.estimateTimeToThreshold(readings, 5.0);
      expect(eta).toBeGreaterThan(4);
      expect(eta).toBeLessThan(7);
    });

    it('returns Infinity for flat or falling trend', () => {
      const flatReadings = makeReadings([4.50, 4.50, 4.50, 4.50, 4.50, 4.50], 5);
      expect(engine.estimateTimeToThreshold(flatReadings, 5.0)).toBe(Infinity);

      const fallingReadings = makeReadings([4.50, 4.40, 4.30, 4.20, 4.10, 4.00], 5);
      expect(engine.estimateTimeToThreshold(fallingReadings, 5.0)).toBe(Infinity);
    });
  });

  describe('computeRiskLevel (static)', () => {
    it('returns CRITICAL when level >= flood threshold', () => {
      expect(DecisionEngine.computeRiskLevel(5.20, 4.50, 5.20)).toBe('CRITICAL');
      expect(DecisionEngine.computeRiskLevel(5.84, 4.50, 5.20)).toBe('CRITICAL');
    });
    it('returns MEDIUM when level >= warning threshold', () => {
      expect(DecisionEngine.computeRiskLevel(4.60, 4.50, 5.20)).toBe('MEDIUM');
    });
    it('returns SAFE when level is low', () => {
      expect(DecisionEngine.computeRiskLevel(2.00, 4.50, 5.20)).toBe('SAFE');
    });
  });
});
