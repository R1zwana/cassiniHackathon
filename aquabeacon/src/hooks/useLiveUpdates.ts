import { useEffect, useRef } from 'react';
import { useMapStore } from '../store/useMapStore';
import { useAlertStore } from '../store/useAlertStore';
import { fetchZones, fetchAlerts, fetchDecisions, fetchCopernicusExtent, fetchRoutes } from '../services/api';
import type { Alert, Zone, Decision, EvacuationRoute } from '../types';

const WS_URL = 'ws://localhost:3001/ws';
const RECONNECT_DELAY_MS = 3000;

export function useLiveUpdates() {
  const {
    setZones, updateZone,
    setDecisions, addDecision,
    setRoutes, updateRouteStatus,
    setCopernicusGeojson, setLastRefreshTime,
    setAlertBanner,
  } = useMapStore();
  const { setAlerts, addAlert, acknowledgeAlert } = useAlertStore();

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  // ── Initial fetch ──────────────────────────────────────────────────────────
  useEffect(() => {
    async function loadInitialData() {
      try {
        const [zones, alerts, decisions, routes] = await Promise.all([
          fetchZones(),
          fetchAlerts(),
          fetchDecisions(),
          fetchRoutes(),
        ]);
        if (!mountedRef.current) return;
        setZones(zones);
        setAlerts(alerts);
        setDecisions(decisions);
        setRoutes(routes);
        setLastRefreshTime(new Date().toISOString());

        // Copernicus extent is optional — don't block on it
        fetchCopernicusExtent()
          .then(extent => { if (mountedRef.current && extent) setCopernicusGeojson(extent); })
          .catch(() => { /* No CEMS key — expected */ });
      } catch (err) {
        console.error('[AquaBeacon] Initial data fetch failed:', err);
      }
    }
    loadInitialData();

    return () => { mountedRef.current = false; };
  }, []);

  // ── WebSocket with auto-reconnect ──────────────────────────────────────────
  useEffect(() => {
    function connect() {
      if (!mountedRef.current) return;

      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        console.info('[WS] Connected to AquaBeacon backend');
        ws.send(JSON.stringify({ type: 'PING' }));
      };

      ws.onmessage = (event) => {
        if (!mountedRef.current) return;
        try {
          const data = JSON.parse(event.data as string);
          switch (data.type) {
            case 'HEARTBEAT':
              break;
            case 'ZONE_UPDATE':
              updateZone({ ...data.zone, lastUpdated: new Date(data.zone.lastUpdated) } as Zone);
              break;
            case 'ALERT_NEW': {
              const alert: Alert = {
                ...data.alert,
                timestamp: new Date(data.alert.createdAt ?? data.alert.timestamp),
              };
              addAlert(alert);
              if (alert.severity === 'CRITICAL' || alert.severity === 'HIGH') {
                setAlertBanner(alert);
              }
              break;
            }
            case 'ALERT_ACKNOWLEDGED':
              acknowledgeAlert(data.alertId as string);
              break;
            case 'DECISION_NEW':
              addDecision({
                ...data.decision,
                timestamp: new Date(data.decision.createdAt ?? data.decision.timestamp),
              } as Decision);
              break;
            case 'ROUTE_STATUS_CHANGED':
              updateRouteStatus(data.routeId as string, data.status as EvacuationRoute['status']);
              break;
            case 'DATA_REFRESH_COMPLETE':
              setLastRefreshTime(data.timestamp as string);
              break;
          }
        } catch (err) {
          console.error('[WS] Failed to parse message:', err);
        }
      };

      ws.onclose = () => {
        if (!mountedRef.current) return;
        console.info('[WS] Disconnected — reconnecting in 3s...');
        reconnectTimer.current = setTimeout(connect, RECONNECT_DELAY_MS);
      };

      ws.onerror = (e) => {
        console.warn('[WS] Error:', e);
        ws.close(); // triggers onclose → reconnect
      };
    }

    mountedRef.current = true;
    connect();

    return () => {
      mountedRef.current = false;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, []);
}
