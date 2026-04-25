// PRODUCTION: Replace simulation with:
// const ws = new WebSocket(import.meta.env.VITE_WS_URL);
// ws.onmessage = (event) => { const alert = JSON.parse(event.data); ... }

import { useEffect } from 'react';
import { useAlertStore } from '../store/useAlertStore';
import { useMapStore } from '../store/useMapStore';
import type { Alert } from '../types/index';

const SIMULATION_ENABLED = true;
const SIMULATION_INTERVAL_MS = 45000;

const ZONE_NAMES: Record<string, string> = {
  'HU-BAL-01': 'Balaton South Shore',
  'HU-DRA-01': 'Dráva Confluence Zone',
  'HU-EGE-01': 'Eger Valley Catchment',
};
const ZONE_IDS = Object.keys(ZONE_NAMES);

let counter = 10;

export function useAlertSimulation(): void {
  const { addAlert } = useAlertStore();
  const { setAlertBanner } = useMapStore();

  useEffect(() => {
    if (!SIMULATION_ENABLED) return;

    const timer = setInterval(() => {
      const zoneId = ZONE_IDS[Math.floor(Math.random() * ZONE_IDS.length)]!;
      const zoneName = ZONE_NAMES[zoneId]!;
      const alert: Alert = {
        id: `ALT-SIM-${++counter}`,
        severity: 'HIGH',
        zoneId,
        zoneName,
        message: `Automated alert — ${zoneName} water level rising. Pre-emptive monitoring elevated. GloFAS forecast indicates 68% probability of warning threshold breach within 24h.`,
        timestamp: new Date(),
        acknowledged: false,
        type: 'MONITOR',
      };
      addAlert(alert);
      setAlertBanner(alert);
    }, SIMULATION_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [addAlert, setAlertBanner]);
}
