import type { Zone, Alert, Decision, EvacuationRoute } from '../types';

const API_BASE = 'http://localhost:3001/api/v1';

// ── Zones ────────────────────────────────────────────────────────────────────

export async function fetchZones(): Promise<Zone[]> {
  const res = await fetch(`${API_BASE}/zones`);
  if (!res.ok) throw new Error(`Failed to fetch zones: ${res.status}`);
  const json = await res.json();
  return json.data.map((z: any) => ({
    id: z.id,
    name: z.name,
    region: z.region,
    coordinates: z.coordinates,
    polygon: z.polygon ?? undefined,
    riskLevel: z.riskLevel,
    waterLevel: z.waterLevel,
    warningThreshold: z.warningThreshold,
    floodThreshold: z.floodThreshold,
    trend: z.trend,
    trendDelta: z.trendDelta,
    lastUpdated: new Date(z.lastUpdated),
    sensorId: z.sensorId,
    timeSeries: [], // timeseries fetched separately
  }));
}

export async function fetchTimeseries(zoneId: string, hours = 24) {
  const res = await fetch(`${API_BASE}/zones/${zoneId}/timeseries?hours=${hours}`);
  if (!res.ok) throw new Error(`Failed to fetch timeseries: ${res.status}`);
  const json = await res.json();
  return json.data;
}

export async function fetchForecast(zoneId: string) {
  const res = await fetch(`${API_BASE}/zones/${zoneId}/forecast`);
  if (!res.ok) throw new Error(`Failed to fetch forecast: ${res.status}`);
  const json = await res.json();
  return json.data;
}

// ── Copernicus ───────────────────────────────────────────────────────────────

export async function fetchCopernicusExtent() {
  const res = await fetch(`${API_BASE}/copernicus/flood-extent`);
  if (!res.ok) throw new Error(`Failed to fetch Copernicus extent: ${res.status}`);
  const json = await res.json();
  return json.data; // GeoJSON FeatureCollection
}

// ── Alerts ───────────────────────────────────────────────────────────────────

export async function fetchAlerts(): Promise<Alert[]> {
  const res = await fetch(`${API_BASE}/alerts?status=active`);
  if (!res.ok) throw new Error(`Failed to fetch alerts: ${res.status}`);
  const json = await res.json();
  return json.data.map((a: any) => ({
    id: a.id,
    severity: a.severity,
    zoneId: a.zoneId,
    zoneName: a.zoneId, // backend doesn't join zone name; use zoneId as fallback
    message: a.message,
    timestamp: new Date(a.createdAt),
    acknowledged: a.acknowledged,
    type: a.type,
  }));
}

export async function acknowledgeAlert(alertId: string) {
  const res = await fetch(`${API_BASE}/alerts/${alertId}/acknowledge`, { method: 'POST' });
  if (!res.ok) throw new Error(`Failed to acknowledge alert: ${res.status}`);
  return res.json();
}

// ── Decisions ────────────────────────────────────────────────────────────────

export async function fetchDecisions(): Promise<Decision[]> {
  const res = await fetch(`${API_BASE}/decisions?status=active`);
  if (!res.ok) throw new Error(`Failed to fetch decisions: ${res.status}`);
  const json = await res.json();
  return json.data.map((d: any) => ({
    id: d.id,
    type: d.type,
    priority: d.priority,
    zoneId: d.zoneId,
    zoneName: d.zoneId, // fallback
    message: d.message,
    timestamp: new Date(d.createdAt),
    acknowledged: d.acknowledged,
    relatedRouteId: d.relatedRouteId ?? undefined,
  }));
}

// ── Routes ───────────────────────────────────────────────────────────────────

export async function fetchRoutes(): Promise<EvacuationRoute[]> {
  const res = await fetch(`${API_BASE}/routes`);
  if (!res.ok) throw new Error(`Failed to fetch routes: ${res.status}`);
  const json = await res.json();
  return json.data.map((r: any) => ({
    id: r.id,
    name: r.name,
    status: r.status,
    geometry: r.geometry, // backend already returns this as `geometry`
    capacity: r.capacity ?? '',
    description: r.description ?? '',
    color: r.colorHex ?? '#00B8A0', // backend field is `colorHex`, frontend expects `color`
  }));
}
