import { create } from 'zustand';
import type { Alert, TabKey, LayerKey, Zone, Decision, EvacuationRoute } from '../types';

interface MapState {
  selectedZoneId: string | null;
  activeTab: TabKey;
  layerVisibility: Record<LayerKey, boolean>;
  alertBanner: Alert | null;
  
  // Live data
  zones: Zone[];
  decisions: Decision[];
  routes: EvacuationRoute[];
  copernicusGeojson: GeoJSON.FeatureCollection | null;
  lastRefreshTime: string | null;
  
  // Actions
  setSelectedZone: (id: string | null) => void;
  setActiveTab: (tab: TabKey) => void;
  toggleLayer: (layer: LayerKey) => void;
  setAlertBanner: (alert: Alert | null) => void;
  
  setZones: (zones: Zone[]) => void;
  updateZone: (zone: Zone) => void;
  setDecisions: (decisions: Decision[]) => void;
  addDecision: (decision: Decision) => void;
  setRoutes: (routes: EvacuationRoute[]) => void;
  updateRouteStatus: (routeId: string, status: EvacuationRoute['status']) => void;
  setCopernicusGeojson: (geojson: GeoJSON.FeatureCollection) => void;
  setLastRefreshTime: (time: string) => void;
}

export const useMapStore = create<MapState>((set) => ({
  selectedZoneId: 'HU-DAB-01',
  activeTab: 'DECISIONS',
  layerVisibility: {
    riskZones: true,
    floodExtent: true,
    beacons: true,
    routes: true,
  },
  alertBanner: null,
  
  zones: [],
  decisions: [],
  routes: [],
  copernicusGeojson: null,
  lastRefreshTime: null,
  
  setSelectedZone: (id) => set({ selectedZoneId: id }),
  setActiveTab: (tab) => set({ activeTab: tab }),
  toggleLayer: (layer) =>
    set((state) => ({
      layerVisibility: {
        ...state.layerVisibility,
        [layer]: !state.layerVisibility[layer],
      },
    })),
  setAlertBanner: (alert) => set({ alertBanner: alert }),
  
  setZones: (zones) => set({ zones }),
  updateZone: (zone) => set((state) => ({
    zones: state.zones.map(z => z.id === zone.id ? zone : z)
  })),
  setDecisions: (decisions) => set({ decisions }),
  addDecision: (decision) => set((state) => {
    if (state.decisions.find(d => d.id === decision.id)) return state;
    return { decisions: [decision, ...state.decisions] };
  }),
  setRoutes: (routes) => set({ routes }),
  updateRouteStatus: (routeId, status) => set((state) => ({
    routes: state.routes.map(r => r.id === routeId ? { ...r, status } : r)
  })),
  setCopernicusGeojson: (copernicusGeojson) => set({ copernicusGeojson }),
  setLastRefreshTime: (lastRefreshTime) => set({ lastRefreshTime }),
}));
