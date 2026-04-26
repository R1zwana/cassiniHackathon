# AquaBeacon - Disaster Risk Analytics Dashboard

Welcome to **AquaBeacon**, a mission-critical platform designed for real-time flood monitoring, disaster risk assessment, and automated emergency decision support. 

AquaBeacon integrates satellite data, ground sensors, and predictive modeling to provide actionable insights for emergency response teams. It was developed for the 11th CASSINI Hackathon (2026) – EU Space for Water.

---

## 🏗 System Architecture

AquaBeacon follows a modern full-stack architecture optimized for low-latency updates and high reliability:

### 1. Backend (Node.js + Fastify)
The backend serves as the "brain" of the system, handling data ingestion, risk analysis, and real-time broadcasting.
- **API Framework**: Fastify (selected for its high throughput and low overhead).
- **Database**: PostgreSQL for persistent storage of zones, alerts, and historical telemetry.
- **Cache**: Redis for fast retrieval of frequently accessed real-time data.
- **WebSocket Server**: Provides an always-on connection to the frontend for sub-second alert delivery.

### 2. Frontend (React + Vite)
The frontend is a high-performance single-page application (SPA) focused on situational awareness.
- **Mapping**: Leaflet.js with custom overlays for risk zones and sensor locations.
- **Data Visualization**: Recharts for visualizing water level trends and forecasts.
- **State Management**: Zustand for light, predictable, and performant state handling.
- **Real-time Sync**: A custom `useLiveUpdates` hook that maintains WebSocket synchronization.

---

## 🧠 Core Intelligence: The Decision Engine

The heart of AquaBeacon is the **Decision Engine** (`aquabeacon-backend/src/services/DecisionEngine.ts`). It transforms raw sensor data into actionable intelligence using three primary methods:

### 1. Rule-Based Analysis
Every zone is evaluated against predefined thresholds:
- **EVACUATE CRITICAL**: Level exceeds flood threshold AND trend is rapidly rising (>0.1 m/h).
- **EVACUATE HIGH**: Level exceeds flood threshold but is stable.
- **MONITOR HIGH**: Warning threshold exceeded with a rising trend.
- **MONITOR MEDIUM**: Approaching warning threshold (within 15%).

### 2. Predictive Modeling (Linear Regression)
The system performs linear regression on the last 6 sensor readings to estimate the **ETA to Threshold Breach**. This allows operators to act *before* a flood occurs.

### 3. Cascade Risk Analysis (River Topology)
AquaBeacon understands the "Hungarian river system" (Danube, Tisza, etc.). If an upstream zone (e.g., Danube Bend) becomes critical, the system automatically elevates the risk for downstream zones (e.g., Budapest) even if their local sensors are currently safe.

---

## 🛰 Data Integration

- **In-Situ Sensors**: Real-time water level and flow speed readings.
- **Copernicus EMS**: Integration with EU satellite data to visualize actual flood extents on the map.
- **EFAS Forecasts**: Integration with the European Flood Awareness System for long-term predictive windows.

---

## 🛠 Project Structure

### `aquabeacon/` (Frontend)
- `src/components/map/`: Leaflet map implementation and layers.
- `src/components/panels/`: Specialized UI for Decision Engine and Charts.
- `src/store/`: Zustand stores for Map, Alerts, and User preferences.
- `src/hooks/`: `useLiveUpdates` (WS logic), `useRealTimeClock` (UTC sync).

### `aquabeacon-backend/` (Backend)
- `src/services/`: Core logic (DecisionEngine, AlertService, CopernicusService).
- `src/jobs/`: `DataRefreshJob.ts` — handles background polling and analysis.
- `src/websocket/`: `AlertBroadcaster.ts` — manages client connections.
- `src/routes/`: REST API endpoints for zones, alerts, and time-series data.

---

## 🚀 Setup Instructions

### Prerequisites
- Node.js (v18+)
- PostgreSQL
- Redis

### Backend Setup
1. Navigate to `aquabeacon-backend`.
2. Install dependencies: `npm install`
3. Configure environment variables (refer to `.env.example`).
4. Start the server: `npm run dev`

### Frontend Setup
1. Navigate to `aquabeacon`.
2. Install dependencies: `npm install`
3. Start the development server: `npm run dev`

---

## 🚦 Getting Started for New Users

1.  **Observe the Map**: Safe zones are Green, Warning zones are Amber, and Critical zones are Red.
2.  **Check the Decision Engine**: The right sidebar provides specific, auditable reasons for every emergency recommendation.
3.  **Monitor the Alerts**: The notification bell and top banner will alert you to new high-priority events in real-time.
4.  **Analyze Trends**: Click on any zone to see detailed telemetry charts and forecast data.

---

*AquaBeacon was developed for the 11th CASSINI Hackathon (2026) – EU Space for Water.*
