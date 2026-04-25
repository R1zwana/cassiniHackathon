import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import type { Zone } from '../../types/index';
import { RiskBadge, getRiskColor } from '../ui/Badge';
import { useZoneSelection } from '../../hooks/useZoneSelection';
import { useMapStore } from '../../store/useMapStore';

interface ZoneCardProps {
  zone: Zone;
}

export function ZoneCard({ zone }: ZoneCardProps) {
  const { selectedZoneId } = useMapStore();
  const { selectZone } = useZoneSelection();

  const isSelected = selectedZoneId === zone.id;
  const isRising = zone.trend === 'RISING';
  const isFalling = zone.trend === 'FALLING';
  const TrendIcon = isRising ? TrendingUp : isFalling ? TrendingDown : Minus;
  
  const riskColor = getRiskColor(zone.riskLevel);
  const percentToFlood = Math.min(100, (zone.waterLevel / zone.floodThreshold) * 100);

  return (
    <div
      onClick={() => selectZone(zone.id)}
      className={`px-4 py-3 cursor-pointer border-b tactical-card relative ${isSelected ? 'angled-cut' : ''}`}
      style={{
        backgroundColor: isSelected ? 'var(--bg-elevated)' : 'transparent',
        borderBottomColor: 'var(--border)',
        borderLeftWidth: '3px',
        borderLeftStyle: 'solid',
        borderLeftColor: isSelected ? riskColor : 'transparent',
        boxShadow: isSelected ? `-4px 0 12px ${riskColor}40` : 'none',
      }}
    >
      <div className="flex justify-between items-start mb-2">
        <div className="flex-1 min-w-0 pr-2">
          <h3 className="font-mono text-[11px] tracking-widest truncate mb-1" style={{ color: 'var(--text-primary)' }}>
            {zone.name.toUpperCase()}
          </h3>
          <p className="font-mono text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
            {zone.id} · {zone.region}
          </p>
        </div>
        <RiskBadge level={zone.riskLevel} />
      </div>

      <div className="flex justify-between items-end mt-3">
        <div className="flex flex-col">
          <span className="font-mono text-[10px] mb-0.5" style={{ color: 'var(--text-muted)' }}>WATER LEVEL</span>
          <div className="flex items-baseline gap-1.5">
            <span 
              className={`font-mono text-[18px] font-medium ${zone.riskLevel === 'CRITICAL' ? 'glow-text-critical' : zone.riskLevel === 'SAFE' ? 'glow-text-safe' : ''}`} 
              style={{ color: riskColor }}
            >
              {zone.waterLevel.toFixed(2)}m
            </span>
            <div className="flex items-center" style={{ color: isRising ? '#FF6B00' : isFalling ? '#00C48C' : '#7A90AA' }}>
              <TrendIcon size={12} strokeWidth={3} />
              <span className="font-mono text-[10px] ml-0.5">
                {Math.abs(zone.trendDelta).toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end w-24">
          <div className="flex justify-between w-full font-mono text-[9px] mb-1" style={{ color: 'var(--text-muted)' }}>
            <span>WARN {zone.warningThreshold}m</span>
          </div>
          {/* Progress bar */}
          <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-base)' }}>
            <div 
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${percentToFlood}%`, backgroundColor: riskColor }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
