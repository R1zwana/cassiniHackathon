import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Polygon, Polyline, Marker, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useMapStore } from '../../store/useMapStore';
import { getRiskColor, getRiskBorderColor } from '../ui/Badge';
import { IconButton } from '../ui/IconButton';
import { Layers, Map as MapIcon, Navigation } from 'lucide-react';
import type { Zone } from '../../types/index';

// Fix for default Leaflet icon paths in Vite
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Component to handle programmatic map movements
function MapController({ selectedZoneId }: { selectedZoneId: string | null }) {
  const map = useMap();
  const { zones } = useMapStore();
  
  useEffect(() => {
    if (selectedZoneId) {
      const zone = zones.find(z => z.id === selectedZoneId);
      if (zone) {
        map.flyTo([zone.coordinates.lat, zone.coordinates.lng], 10, {
          duration: 1.5,
          easeLinearity: 0.25
        });
      }
    }
  }, [selectedZoneId, map]);

  return null;
}

// Custom Beacon Marker Icon Generator
function createBeaconIcon(zone: Zone, isSelected: boolean) {
  const color = getRiskColor(zone.riskLevel);
  const isCritical = zone.riskLevel === 'CRITICAL';
  const size = isSelected ? 24 : 16;
  
  const html = `
    <div style="position: relative; width: ${size}px; height: ${size}px; display: flex; align-items: center; justify-content: center;">
      ${zone.riskLevel !== 'SAFE' && zone.riskLevel !== 'LOW' ? `
        <div class="beacon-pulse-ring ${isCritical ? 'fast' : ''}" style="background-color: ${color};"></div>
      ` : ''}
      <div style="
        width: 100%; 
        height: 100%; 
        border-radius: 50%; 
        background-color: ${color}; 
        border: 2px solid #FFF; 
        box-shadow: 0 0 10px rgba(0,0,0,0.5);
        z-index: 2;
        position: relative;
      "></div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-beacon-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export function MapPanel() {
  const { selectedZoneId, layerVisibility, setSelectedZone, toggleLayer, zones, routes, copernicusGeojson } = useMapStore();

  return (
    <div className="absolute inset-0 z-0 left-72 right-[420px] top-14 bottom-10" style={{ background: 'var(--bg-base)' }}>
      <MapContainer 
        center={[47.4979, 19.0402]} // Budapest roughly center
        zoom={8} 
        style={{ height: '100%', width: '100%', backgroundColor: 'var(--bg-base)' }}
        zoomControl={false}
      >
        <MapController selectedZoneId={selectedZoneId} />

        {/* Dark theme CARTO basemap */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />

        {/* Flood Extent Layer (Copernicus EMSR759) */}
        {layerVisibility.floodExtent && copernicusGeojson && copernicusGeojson.features.map((feature, idx) => {
          if (feature.geometry.type === 'Polygon') {
            // Swap GeoJSON [lng, lat] to Leaflet [lat, lng]
            const coords = feature.geometry.coordinates[0].map((c: any) => [c[1], c[0]] as [number, number]);
            return (
              <Polygon 
                key={`extent-${idx}`}
                positions={coords}
                pathOptions={{
                  fillColor: '#1A7FD4',
                  fillOpacity: 0.4,
                  color: '#7AC4FF',
                  weight: 1,
                  dashArray: '4'
                }}
              >
                <Tooltip sticky>Copernicus EMS Flood Extent (SAR)</Tooltip>
              </Polygon>
            );
          }
          return null;
        })}

        {/* Monitored Zones Layer */}
        {layerVisibility.riskZones && zones.map(zone => {
          if (!zone.polygon) return null;
          // Swap GeoJSON [lng, lat] to Leaflet [lat, lng]
          const coords = zone.polygon.coordinates[0].map(c => [c[1], c[0]] as [number, number]);
          const isSelected = selectedZoneId === zone.id;
          
          return (
            <Polygon
              key={`zone-${zone.id}`}
              positions={coords}
              eventHandlers={{
                click: () => setSelectedZone(zone.id)
              }}
              pathOptions={{
                fillColor: getRiskColor(zone.riskLevel),
                fillOpacity: isSelected ? 0.2 : 0.05,
                color: getRiskColor(zone.riskLevel),
                weight: isSelected ? 2 : 1,
              }}
            >
              <Tooltip sticky>{zone.name} ({zone.id})</Tooltip>
            </Polygon>
          );
        })}

        {/* Evacuation Routes Layer */}
        {layerVisibility.routes && routes.map(route => {
          const coords = route.geometry.coordinates.map(c => [c[1], c[0]] as [number, number]);
          return (
            <Polyline
              key={`route-${route.id}`}
              positions={coords}
              pathOptions={{
                color: route.color,
                weight: 4,
                opacity: 0.8,
                dashArray: route.status === 'CLOSED' ? '10, 10' : undefined
              }}
            >
              <Tooltip sticky>
                <strong>{route.name}</strong><br/>
                Status: {route.status}
              </Tooltip>
            </Polyline>
          );
        })}

        {/* Beacons / Sensors Layer */}
        {layerVisibility.beacons && zones.map(zone => (
          <Marker
            key={`beacon-${zone.id}`}
            position={[zone.coordinates.lat, zone.coordinates.lng]}
            icon={createBeaconIcon(zone, selectedZoneId === zone.id)}
            eventHandlers={{
              click: () => setSelectedZone(zone.id)
            }}
          >
            <Tooltip direction="top" offset={[0, -10]}>
              <div className="text-center">
                <strong>{zone.sensorId}</strong><br/>
                Level: {zone.waterLevel}m
              </div>
            </Tooltip>
          </Marker>
        ))}
      </MapContainer>

      {/* Layer Controls Overlaid on Map */}
      <div className="absolute top-4 right-4 z-[400] flex flex-col gap-2">
        <IconButton 
          label="Toggle Zones" 
          active={layerVisibility.riskZones} 
          onClick={() => toggleLayer('riskZones')}
        >
          <MapIcon size={16} />
        </IconButton>
        <IconButton 
          label="Toggle Beacons" 
          active={layerVisibility.beacons} 
          onClick={() => toggleLayer('beacons')}
        >
          <Layers size={16} />
        </IconButton>
        <IconButton 
          label="Toggle Routes" 
          active={layerVisibility.routes} 
          onClick={() => toggleLayer('routes')}
        >
          <Navigation size={16} />
        </IconButton>
      </div>
    </div>
  );
}
