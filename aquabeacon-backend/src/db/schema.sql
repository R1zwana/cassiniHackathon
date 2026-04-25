-- AquaBeacon Database Schema
-- Run with: psql -d aquabeacon -f src/db/schema.sql

-- PostGIS for geometry support (optional — comment out if not installed)
-- CREATE EXTENSION IF NOT EXISTS postgis;

-- UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Zones ───────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS zones (
  id                  VARCHAR(20)       PRIMARY KEY,   -- e.g. 'HU-DAB-01'
  name                VARCHAR(100)      NOT NULL,
  region              VARCHAR(100)      NOT NULL,
  lat                 DOUBLE PRECISION  NOT NULL,
  lng                 DOUBLE PRECISION  NOT NULL,
  polygon_geojson     JSONB,                           -- GeoJSON Polygon
  warning_threshold_m NUMERIC(5,2)      NOT NULL,
  flood_threshold_m   NUMERIC(5,2)      NOT NULL,
  sensor_id           VARCHAR(50)       NOT NULL,
  created_at          TIMESTAMPTZ       DEFAULT NOW()
);

-- ─── Sensor Readings ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS sensor_readings (
  id          BIGSERIAL        PRIMARY KEY,
  zone_id     VARCHAR(20)      REFERENCES zones(id) ON DELETE CASCADE,
  water_level NUMERIC(6,3)     NOT NULL,               -- meters
  rainfall_mm NUMERIC(6,2),
  recorded_at TIMESTAMPTZ      NOT NULL,
  source      VARCHAR(50)      DEFAULT 'SENSOR'
                               CHECK (source IN ('SENSOR','EFAS','SIMULATED'))
);

CREATE INDEX IF NOT EXISTS idx_sensor_readings_zone_time
  ON sensor_readings (zone_id, recorded_at DESC);

-- ─── Alerts ──────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS alerts (
  id              VARCHAR(36)  PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id         VARCHAR(20)  REFERENCES zones(id) ON DELETE CASCADE,
  severity        VARCHAR(20)  NOT NULL CHECK (severity IN ('CRITICAL','HIGH','MEDIUM')),
  type            VARCHAR(30)  NOT NULL,
  message         TEXT         NOT NULL,
  acknowledged    BOOLEAN      DEFAULT FALSE,
  acknowledged_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ  DEFAULT NOW()
);

-- ─── Decisions ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS decisions (
  id               VARCHAR(36)  PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id          VARCHAR(20)  REFERENCES zones(id) ON DELETE CASCADE,
  type             VARCHAR(30)  NOT NULL
                                CHECK (type IN ('EVACUATE','MONITOR','ROUTE_OPEN','ROUTE_CLOSED','RESOURCE')),
  priority         VARCHAR(20)  NOT NULL CHECK (priority IN ('CRITICAL','HIGH','MEDIUM')),
  message          TEXT         NOT NULL,
  acknowledged     BOOLEAN      DEFAULT FALSE,
  related_route_id VARCHAR(20),
  created_at       TIMESTAMPTZ  DEFAULT NOW(),
  expires_at       TIMESTAMPTZ
);

-- ─── Evacuation Routes ────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS evacuation_routes (
  id               VARCHAR(20)  PRIMARY KEY,
  name             VARCHAR(100) NOT NULL,
  status           VARCHAR(20)  DEFAULT 'OPEN'
                                CHECK (status IN ('OPEN','CLOSED','CONGESTED')),
  geometry_geojson JSONB        NOT NULL,              -- GeoJSON LineString
  capacity         VARCHAR(50),
  description      TEXT,
  color_hex        VARCHAR(7)
);

-- ─── Copernicus Cache ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS copernicus_cache (
  activation_id VARCHAR(20)  PRIMARY KEY,              -- e.g. 'EMSR759'
  event_name    VARCHAR(200),
  geojson       JSONB        NOT NULL,
  fetched_at    TIMESTAMPTZ  DEFAULT NOW()
);
