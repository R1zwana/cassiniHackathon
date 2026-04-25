/**
 * AquaBeacon — Shared TypeScript Types
 * All domain types for zones, alerts, decisions, forecasts and API contracts.
 */

// ─── Risk & Status Enums ────────────────────────────────────────────────────

export type RiskLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'SAFE';
export type TrendDirection = 'RISING' | 'FALLING' | 'STABLE';
export type AlertSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM';
export type DecisionType = 'EVACUATE' | 'MONITOR' | 'ROUTE_OPEN' | 'ROUTE_CLOSED' | 'RESOURCE';
export type DecisionPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM';
export type RouteStatus = 'OPEN' | 'CLOSED' | 'CONGESTED';
export type DataSource = 'SENSOR' | 'EFAS' | 'SIMULATED';
export type ForecastSource = 'EFAS' | 'SYNTHETIC';

// ─── Database Row Types ──────────────────────────────────────────────────────

export interface ZoneRow {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  polygon_geojson: GeoJSON.Polygon | null;
  warning_threshold_m: number;
  flood_threshold_m: number;
  sensor_id: string;
  created_at: string;
}

export interface SensorReadingRow {
  id: number;
  zone_id: string;
  water_level: number;
  rainfall_mm: number | null;
  recorded_at: string;
  source: DataSource;
}

export interface AlertRow {
  id: string;
  zone_id: string;
  severity: AlertSeverity;
  type: DecisionType;
  message: string;
  acknowledged: boolean;
  acknowledged_at: string | null;
  created_at: string;
}

export interface DecisionRow {
  id: string;
  zone_id: string;
  type: DecisionType;
  priority: DecisionPriority;
  message: string;
  acknowledged: boolean;
  related_route_id: string | null;
  created_at: string;
  expires_at: string | null;
}

export interface EvacuationRouteRow {
  id: string;
  name: string;
  status: RouteStatus;
  geometry_geojson: GeoJSON.LineString;
  capacity: string | null;
  description: string | null;
  color_hex: string | null;
}

// ─── Domain / API Types ──────────────────────────────────────────────────────

export interface Zone {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  polygon_geojson: GeoJSON.Polygon | null;
  warning_threshold_m: number;
  flood_threshold_m: number;
  sensor_id: string;
}

export interface ZoneSummary {
  id: string;
  name: string;
  region: string;
  coordinates: { lat: number; lng: number };
  polygon: GeoJSON.Polygon | null;
  riskLevel: RiskLevel;
  waterLevel: number;
  warningThreshold: number;
  floodThreshold: number;
  trend: TrendDirection;
  trendDelta: number;
  lastUpdated: string;
  sensorId: string;
}

export interface ZoneWithReadings extends Zone {
  readings: SensorReading[];
  currentLevel: number;
  riskLevel: RiskLevel;
  trend: TrendDirection;
  trendDelta: number;
}

export interface SensorReading {
  id: number;
  zoneId: string;
  waterLevel: number;
  rainfallMm: number | null;
  recordedAt: Date;
  source: DataSource;
}

export interface Alert {
  id: string;
  zoneId: string;
  severity: AlertSeverity;
  type: DecisionType;
  message: string;
  acknowledged: boolean;
  acknowledgedAt: Date | null;
  createdAt: Date;
}

export interface Decision {
  id: string;
  zoneId: string;
  type: DecisionType;
  priority: DecisionPriority;
  message: string;
  acknowledged: boolean;
  relatedRouteId: string | null;
  createdAt: Date;
  expiresAt: Date | null;
}

export interface EvacuationRoute {
  id: string;
  name: string;
  status: RouteStatus;
  geometry: GeoJSON.LineString;
  capacity: string | null;
  description: string | null;
  colorHex: string | null;
}

export interface ForecastPoint {
  timestamp: string;
  predictedLevel: number;
  rainfallMm: number;
  floodProbability: number;
}

export interface ZoneForecast {
  zoneId: string;
  generatedAt: string;
  source: ForecastSource;
  points: ForecastPoint[];
  peakLevel: number;
  peakTimestamp: string;
  thresholdBreachProbability: number;
}

// ─── API Response Envelope ───────────────────────────────────────────────────

export interface ApiResponse<T> {
  success: true;
  data: T;
  meta?: {
    count?: number;
    updatedAt?: string;
    source?: string;
    activationId?: string;
    event?: string;
    date?: string;
    satellite?: string;
    fetchedAt?: string;
  };
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

// ─── WebSocket Message Types ─────────────────────────────────────────────────

export type WsMessage =
  | { type: 'CONNECTED'; clientId: string; serverTime: string }
  | { type: 'HEARTBEAT'; serverTime: string }
  | { type: 'ALERT_NEW'; alert: Alert }
  | { type: 'ALERT_ACKNOWLEDGED'; alertId: string }
  | { type: 'ZONE_UPDATE'; zone: ZoneSummary }
  | { type: 'DECISION_NEW'; decision: Decision }
  | { type: 'ROUTE_STATUS_CHANGED'; routeId: string; status: RouteStatus }
  | { type: 'DATA_REFRESH_COMPLETE'; zonesUpdated: number; timestamp: string };

export type WsClientMessage =
  | { type: 'SUBSCRIBE_ZONE'; zoneId: string }
  | { type: 'PING' };

// ─── GeoJSON namespace (minimal, to avoid @types/geojson dependency issues) ──

declare global {
  namespace GeoJSON {
    interface Polygon {
      type: 'Polygon';
      coordinates: number[][][];
    }
    interface LineString {
      type: 'LineString';
      coordinates: number[][];
    }
    interface Feature<G = Polygon | LineString> {
      type: 'Feature';
      geometry: G;
      properties: Record<string, unknown> | null;
    }
    interface FeatureCollection<G = Polygon | LineString> {
      type: 'FeatureCollection';
      features: Feature<G>[];
    }
  }
}
