# AquaBeacon - Disaster Risk Analytics Dashboard

AquaBeacon is a high-performance, real-time analytics platform designed for flood monitoring and disaster risk assessment. It integrates satellite data, ground sensors, and predictive modeling to provide actionable insights for emergency response teams.

## Features
- **Real-Time Monitoring**: Live water level tracking and sensor data visualization.
- **Interactive Map**: Geospatial visualization of flood-prone zones and alert areas using Leaflet.
- **Predictive Analytics**: Forecast charts and decision-support panels using Recharts.
- **Alert System**: Automated simulation and live updates for critical water level thresholds.

## Technology Stack
### Frontend
- **Framework**: React + Vite
- **Styling**: Tailwind CSS
- **State Management**: Zustand
- **Mapping**: Leaflet + React Leaflet
- **Charts**: Recharts
- **Animations**: Framer Motion
- **Icons**: Lucide React

### Backend
- **Platform**: Node.js
- **Database**: PostgreSQL
- **Caching**: Redis
- **Validation**: Zod

## Setup Instructions
### Prerequisites
- Node.js (v18+)
- PostgreSQL
- Redis

### Backend Setup
1. Navigate to `aquabeacon-backend`.
2. Install dependencies: `npm install`
3. Configure environment variables.
4. Start the server: `npm run dev`

### Frontend Setup
1. Navigate to `aquabeacon`.
2. Install dependencies: `npm install`
3. Start the development server: `npm run dev`
