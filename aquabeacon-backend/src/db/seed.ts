/**
 * AquaBeacon Seed Script
 * Inserts 7 Hungarian zones, ~2,688 sensor readings, alerts, decisions, and routes.
 * Run with: npm run seed
 */
import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env['DATABASE_URL'] });

// ─── Zone definitions ────────────────────────────────────────────────────────
const ZONES = [
  { id: 'HU-DAB-01', name: 'Danube Bend Sector',    region: 'Pest County',              lat: 47.7833, lng: 18.9167, warn: 4.50, flood: 5.20, sensor: 'SEN-DAB-001' },
  { id: 'HU-GYR-01', name: 'Győr Basin',            region: 'Győr-Moson-Sopron County', lat: 47.6875, lng: 17.6504, warn: 3.80, flood: 4.50, sensor: 'SEN-GYR-001' },
  { id: 'HU-TIS-01', name: 'Tisza Valley North',    region: 'Borsod-Abaúj-Zemplén',     lat: 48.1191, lng: 21.4048, warn: 3.50, flood: 4.20, sensor: 'SEN-TIS-001' },
  { id: 'HU-BAL-01', name: 'Balaton South Shore',   region: 'Somogy County',             lat: 46.7436, lng: 17.6939, warn: 0.90, flood: 1.30, sensor: 'SEN-BAL-001' },
  { id: 'HU-BUD-01', name: 'Budapest Floodplain',   region: 'Budapest',                  lat: 47.4979, lng: 19.0402, warn: 4.50, flood: 6.00, sensor: 'SEN-BUD-001' },
  { id: 'HU-DRA-01', name: 'Dráva Confluence Zone', region: 'Baranya County',            lat: 45.9611, lng: 17.4636, warn: 3.20, flood: 4.00, sensor: 'SEN-DRA-001' },
  { id: 'HU-EGE-01', name: 'Eger Valley Catchment', region: 'Heves County',              lat: 47.9025, lng: 20.3772, warn: 1.80, flood: 2.50, sensor: 'SEN-EGE-001' },
];

// GeoJSON polygons for key zones
const POLYGONS: Record<string, object> = {
  'HU-DAB-01': { type: 'Polygon', coordinates: [[[18.72,47.76],[18.85,47.73],[18.99,47.80],[18.88,47.83],[18.73,47.79],[18.72,47.76]]] },
  'HU-GYR-01': { type: 'Polygon', coordinates: [[[17.60,47.67],[17.72,47.67],[17.72,47.72],[17.60,47.72],[17.60,47.67]]] },
  'HU-TIS-01': { type: 'Polygon', coordinates: [[[21.35,48.09],[21.46,48.09],[21.46,48.16],[21.35,48.16],[21.35,48.09]]] },
  'HU-BUD-01': { type: 'Polygon', coordinates: [[[18.98,47.45],[19.10,47.45],[19.10,47.55],[18.98,47.55],[18.98,47.45]]] },
  'HU-BAL-01': { type: 'Polygon', coordinates: [[[17.63,46.72],[17.76,46.72],[17.76,46.77],[17.63,46.77],[17.63,46.72]]] },
  'HU-DRA-01': { type: 'Polygon', coordinates: [[[17.42,45.94],[17.52,45.94],[17.52,45.99],[17.42,45.99],[17.42,45.94]]] },
  'HU-EGE-01': { type: 'Polygon', coordinates: [[[20.34,47.88],[20.42,47.88],[20.42,47.93],[20.34,47.93],[20.34,47.88]]] },
};

// Evacuation routes
const ROUTES = [
  {
    id: 'ROUTE-A',
    name: 'Budapest Emergency Corridor via M0',
    status: 'OPEN',
    color_hex: '#00B8A0',
    capacity: '4,200 vehicles/hour',
    description: 'M0 ring road corridor — primary evacuation for Budapest metropolitan area',
    geometry: {
      type: 'LineString',
      coordinates: [
        [18.98,47.45],[19.00,47.42],[19.05,47.38],[19.12,47.35],
        [19.20,47.33],[19.28,47.35],[19.33,47.40],[19.30,47.48],
        [19.22,47.53],[19.12,47.56],[19.02,47.55],[18.98,47.50],
      ],
    },
  },
  {
    id: 'ROUTE-B',
    name: 'Danube Right Bank Route 11 North',
    status: 'OPEN',
    color_hex: '#7AC4FF',
    capacity: '1,800 vehicles/hour',
    description: 'Route 11 along the right bank of the Danube — Esztergom to Komárom',
    geometry: {
      type: 'LineString',
      coordinates: [
        [18.74,47.79],[18.68,47.80],[18.60,47.81],[18.52,47.80],
        [18.45,47.77],[18.37,47.74],[18.28,47.72],[18.20,47.73],
        [18.12,47.74],[18.05,47.74],
      ],
    },
  },
];

/**
 * Generate realistic sensor readings for 4 days (15-min intervals = 384 per zone).
 */
function generateReadings(zone: typeof ZONES[0]) {
  const readings: Array<{ water_level: number; rainfall_mm: number; recorded_at: Date; source: string }> = [];
  const now = new Date();
  const INTERVALS = 384; // 4 days × 96 per day
  const MS_PER_15MIN = 15 * 60 * 1000;

  // Starting baselines (4 days ago)
  const startLevels: Record<string, number> = {
    'HU-DAB-01': 4.20,  // will surge to 5.84
    'HU-GYR-01': 3.70,  // rising to 4.21
    'HU-TIS-01': 3.60,  // rising to 3.95
    'HU-BAL-01': 1.15,  // stable/declining
    'HU-BUD-01': 4.90,  // stable
    'HU-DRA-01': 2.50,  // slowly declining
    'HU-EGE-01': 0.92,  // stable
  };

  let level = startLevels[zone.id] ?? zone.warn * 0.8;

  for (let i = INTERVALS; i >= 0; i--) {
    const recorded_at = new Date(now.getTime() - i * MS_PER_15MIN);
    const hoursAgo = (i * 15) / 60;

    // Zone-specific trend simulation
    let delta = 0;
    const noise = (Math.random() - 0.5) * 0.04;

    if (zone.id === 'HU-DAB-01') {
      // Flood event starting ~18h ago: gradual rise → sharp peak
      if (hoursAgo > 72) delta = 0;
      else if (hoursAgo > 18) delta = 0.008;
      else if (hoursAgo > 6)  delta = 0.025;  // rapid rise
      else                    delta = 0.010;   // still rising
    } else if (zone.id === 'HU-GYR-01') {
      delta = hoursAgo > 12 ? 0.004 : 0.008;
    } else if (zone.id === 'HU-TIS-01') {
      delta = hoursAgo > 24 ? 0.002 : 0.006;
    } else if (zone.id === 'HU-BAL-01') {
      delta = -0.001;
    } else if (zone.id === 'HU-BUD-01') {
      delta = (Math.random() - 0.52) * 0.003;
    } else if (zone.id === 'HU-DRA-01') {
      delta = -0.002;
    } else if (zone.id === 'HU-EGE-01') {
      delta = (Math.random() - 0.5) * 0.002;
    }

    level = Math.max(0.10, Math.min(9.99, level + delta + noise));
    const rainfall_mm = zone.id === 'HU-DAB-01' && hoursAgo < 24 ? parseFloat((Math.random() * 8 + 2).toFixed(2)) : parseFloat((Math.random() * 3).toFixed(2));

    readings.push({ water_level: parseFloat(level.toFixed(3)), rainfall_mm, recorded_at, source: 'SENSOR' });
  }

  return readings;
}

async function seed(): Promise<void> {
  console.log('🌊 AquaBeacon seed starting...\n');

  try {
    // ── Clear existing data ──────────────────────────────────────────────────
    await pool.query('DELETE FROM decisions');
    await pool.query('DELETE FROM alerts');
    await pool.query('DELETE FROM sensor_readings');
    await pool.query('DELETE FROM evacuation_routes');
    await pool.query('DELETE FROM zones');
    console.log('✓ Cleared existing data');

    // ── Insert zones ──────────────────────────────────────────────────────────
    for (const z of ZONES) {
      await pool.query(
        `INSERT INTO zones (id, name, region, lat, lng, polygon_geojson, warning_threshold_m, flood_threshold_m, sensor_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [z.id, z.name, z.region, z.lat, z.lng, JSON.stringify(POLYGONS[z.id] ?? null), z.warn, z.flood, z.sensor]
      );
    }
    console.log(`✓ Inserted ${ZONES.length} zones`);

    // ── Insert sensor readings ────────────────────────────────────────────────
    let totalReadings = 0;
    for (const zone of ZONES) {
      const readings = generateReadings(zone);
      for (const r of readings) {
        await pool.query(
          `INSERT INTO sensor_readings (zone_id, water_level, rainfall_mm, recorded_at, source)
           VALUES ($1,$2,$3,$4,$5)`,
          [zone.id, r.water_level, r.rainfall_mm, r.recorded_at, r.source]
        );
      }
      totalReadings += readings.length;
      console.log(`  • ${zone.id}: ${readings.length} readings (latest: ${readings[readings.length-1]!.water_level}m)`);
    }
    console.log(`✓ Inserted ${totalReadings} sensor readings`);

    // ── Insert alerts ─────────────────────────────────────────────────────────
    const alerts = [
      {
        zone_id: 'HU-DAB-01', severity: 'CRITICAL', type: 'EVACUATE', acknowledged: false,
        message: 'Water level exceeds flood stage at 5.84m (+1.34m above threshold). Immediate evacuation recommended for Visegrád-Zebegény riverside settlements. Sentinel-1 SAR confirms active inundation of 1,842 ha.',
      },
      {
        zone_id: 'HU-GYR-01', severity: 'HIGH', type: 'MONITOR', acknowledged: false,
        message: 'Rising water levels on Rába-Mosoni-Duna confluence. Current level 4.21m, approaching flood threshold (4.50m). Emergency services on standby.',
      },
      {
        zone_id: 'HU-TIS-01', severity: 'HIGH', type: 'MONITOR', acknowledged: false,
        message: 'Tisza River at Tokaj showing sustained rise (+0.08m/h over 6h). Coordinating with Szabolcs-Szatmár-Bereg County Emergency Directorate.',
      },
      {
        zone_id: 'HU-BUD-01', severity: 'MEDIUM', type: 'MONITOR', acknowledged: true,
        message: 'CASCADE RISK — Upstream Danube Bend sector in CRITICAL state. Budapest monitoring elevated. Pre-position resources at Kopaszi-gát flood barrier.',
      },
      {
        zone_id: 'HU-BAL-01', severity: 'MEDIUM', type: 'MONITOR', acknowledged: true,
        message: 'Balaton South Shore water level at 1.12m, approaching warning stage. Monitoring increased to 15-min intervals.',
      },
    ];

    for (const a of alerts) {
      await pool.query(
        `INSERT INTO alerts (zone_id, severity, type, message, acknowledged, acknowledged_at)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [a.zone_id, a.severity, a.type, a.message, a.acknowledged, a.acknowledged ? new Date(Date.now() - 3600000) : null]
      );
    }
    console.log(`✓ Inserted ${alerts.length} alerts (3 active, 2 acknowledged)`);

    // ── Insert decisions ──────────────────────────────────────────────────────
    const decisions = [
      { zone_id: 'HU-DAB-01', type: 'EVACUATE',      priority: 'CRITICAL', route: 'ROUTE-B',
        message: 'Immediate evacuation — Danube Bend Sector at 5.84m, rising +0.12 m/h. Flood threshold exceeded by 0.64m. Use Route 11 North (ROUTE-B).' },
      { zone_id: 'HU-GYR-01', type: 'MONITOR',       priority: 'HIGH',     route: null,
        message: 'Warning threshold exceeded at 4.21m (+0.41m). Approaching flood stage in ~3.6h at current rate.' },
      { zone_id: 'HU-TIS-01', type: 'MONITOR',       priority: 'HIGH',     route: null,
        message: 'Warning threshold exceeded at 3.95m (+0.45m). Approaching flood stage in ~3.1h at current rate.' },
      { zone_id: 'HU-BUD-01', type: 'MONITOR',       priority: 'HIGH',     route: 'ROUTE-A',
        message: 'CASCADE RISK — Upstream Danube Bend CRITICAL. Flood wave expected at Budapest in ~9h. Pre-position M0 corridor resources.' },
      { zone_id: 'HU-DRA-01', type: 'RESOURCE',      priority: 'MEDIUM',   route: null,
        message: 'Pre-position emergency pumping units at Barcs confluence. Upstream conditions deteriorating.' },
      { zone_id: 'HU-DAB-01', type: 'ROUTE_CLOSED',  priority: 'CRITICAL', route: 'ROUTE-B',
        message: 'Road 11 (Visegrád-Esztergom section) partially submerged. Contraflow established. Use ROUTE-B alternative alignment.' },
    ];

    for (const d of decisions) {
      await pool.query(
        `INSERT INTO decisions (zone_id, type, priority, message, related_route_id, expires_at)
         VALUES ($1,$2,$3,$4,$5,NOW() + INTERVAL '12 hours')`,
        [d.zone_id, d.type, d.priority, d.message, d.route]
      );
    }
    console.log(`✓ Inserted ${decisions.length} decisions`);

    // ── Insert evacuation routes ──────────────────────────────────────────────
    for (const r of ROUTES) {
      await pool.query(
        `INSERT INTO evacuation_routes (id, name, status, geometry_geojson, capacity, description, color_hex)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [r.id, r.name, r.status, JSON.stringify(r.geometry), r.capacity, r.description, r.color_hex]
      );
    }
    console.log(`✓ Inserted ${ROUTES.length} evacuation routes`);

    console.log('\n🟢 Seed complete. Run `npm run dev` to start the server.\n');
  } catch (err) {
    console.error('\n❌ Seed failed:', (err as Error).message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

seed();
