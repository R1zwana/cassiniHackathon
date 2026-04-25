import { useMemo } from 'react';
import { useMapStore } from '../../store/useMapStore';
import { Tabs } from '../ui/Tabs';
import { RiskBadge, getRiskColor } from '../ui/Badge';
import { DecisionPanel } from '../panels/DecisionPanel';
import { WaterLevelChart } from '../panels/WaterLevelChart';
import { ForecastChart } from '../panels/ForecastChart';

export function RightPanel() {
  const { selectedZoneId, activeTab, setActiveTab, zones, decisions } = useMapStore();
  
  const zone = useMemo(() => zones.find(z => z.id === selectedZoneId) || zones[0], [selectedZoneId, zones]);
  const zoneDecisions = useMemo(() => decisions.filter(d => d.zoneId === zone?.id), [zone, decisions]);

  if (!zone) return null;

  return (
    <aside
      id="right-panel"
      className="fixed right-0 top-14 bottom-10 w-[420px] z-30 flex flex-col shadow-[-4px_0_24px_rgba(0,0,0,0.5)] transition-transform duration-300"
      style={{ background: 'var(--bg-surface)', borderLeft: '1px solid var(--border)' }}
    >
      {/* ── Header ────────────────────────────────────────────────────────────── */}
      <div className="px-5 py-4" style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-elevated)' }}>
        <div className="flex justify-between items-start mb-2">
          <div>
            <h2 className="font-mono text-[14px] tracking-widest mb-1" style={{ color: 'var(--text-primary)' }}>
              {zone.name.toUpperCase()}
            </h2>
            <p className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {zone.id} · {zone.region}
            </p>
          </div>
          <RiskBadge level={zone.riskLevel} />
        </div>
        
        <div className="grid grid-cols-3 gap-3 mt-4">
          <div className="flex flex-col">
            <span className="font-mono text-[9px] tracking-widest mb-1" style={{ color: 'var(--text-secondary)' }}>LEVEL</span>
            <span className="font-mono text-[16px] font-medium" style={{ color: getRiskColor(zone.riskLevel) }}>
              {zone.waterLevel.toFixed(2)}m
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-[9px] tracking-widest mb-1" style={{ color: 'var(--text-secondary)' }}>WARN THRESHOLD</span>
            <span className="font-mono text-[16px]" style={{ color: 'var(--text-secondary)' }}>
              {zone.warningThreshold.toFixed(2)}m
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-[9px] tracking-widest mb-1" style={{ color: 'var(--text-secondary)' }}>FLOOD THRESHOLD</span>
            <span className="font-mono text-[16px]" style={{ color: 'var(--risk-critical)' }}>
              {zone.floodThreshold.toFixed(2)}m
            </span>
          </div>
        </div>
      </div>

      <Tabs 
        tabs={[
          { key: 'DECISIONS', label: 'DECISION ENGINE' },
          { key: 'WATER_LEVEL', label: 'TELEMETRY' },
          { key: 'FORECAST', label: 'FORECAST' },
        ]}
        active={activeTab}
        onChange={setActiveTab}
      />

      {/* ── Content Area ──────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto p-5">
        {activeTab === 'DECISIONS' && <DecisionPanel decisions={zoneDecisions} zoneId={zone.id} />}
        {activeTab === 'WATER_LEVEL' && <WaterLevelChart zone={zone} />}
        {activeTab === 'FORECAST' && <ForecastChart zone={zone} />}
      </div>
    </aside>
  );
}
