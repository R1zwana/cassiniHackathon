// PRODUCTION DATA SOURCE:
// Replace mock data with:
// GET /api/v1/zones — returns Zone[]
// GET /api/v1/zones/:id/timeseries?hours=24 — returns TimeSeriesPoint[]
// GET /api/v1/alerts?status=active — returns Alert[]
// WS  /ws — WebSocket for real-time alert push
// Data originates from: Copernicus EFAS API + national sensor network

export type RiskLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'SAFE';
export type TrendDirection = 'RISING' | 'FALLING' | 'STABLE';
export type AlertSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM';
export type DecisionType = 'EVACUATE' | 'MONITOR' | 'ROUTE_OPEN' | 'ROUTE_CLOSED' | 'RESOURCE';
export type LayerKey = 'riskZones' | 'floodExtent' | 'beacons' | 'routes';
export type TabKey = 'DECISIONS' | 'WATER_LEVEL' | 'FORECAST';

export interface TimeSeriesPoint {
  timestamp: Date;
  level: number;
  rainfall?: number;
}

export interface Zone {
  id: string;
  name: string;
  region: string;
  coordinates: { lat: number; lng: number };
  polygon?: GeoJSON.Polygon;
  riskLevel: RiskLevel;
  waterLevel: number;
  warningThreshold: number;
  floodThreshold: number;
  trend: TrendDirection;
  trendDelta: number;
  lastUpdated: Date;
  sensorId: string;
  timeSeries: TimeSeriesPoint[];
}

export interface Alert {
  id: string;
  severity: AlertSeverity;
  zoneId: string;
  zoneName: string;
  message: string;
  timestamp: Date;
  acknowledged: boolean;
  type: DecisionType;
}

export interface Decision {
  id: string;
  type: DecisionType;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  zoneId: string;
  zoneName: string;
  message: string;
  timestamp: Date;
  acknowledged: boolean;
  relatedRouteId?: string;
}

export interface EvacuationRoute {
  id: string;
  name: string;
  status: 'OPEN' | 'CLOSED' | 'CONGESTED';
  geometry: GeoJSON.LineString;
  capacity: string;
  description: string;
  color: string;
}

// GeoJSON minimal types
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
    interface Feature {
      type: 'Feature';
      geometry: Polygon | LineString | { type: string; coordinates: unknown };
      properties: Record<string, unknown> | null;
    }
    interface FeatureCollection {
      type: 'FeatureCollection';
      features: Feature[];
    }
  }
}
