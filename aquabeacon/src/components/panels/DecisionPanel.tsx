import { formatDistanceToNow } from 'date-fns';
import { Cpu, Route as RouteIcon } from 'lucide-react';
import { useMapStore } from '../../store/useMapStore';
import type { Decision } from '../../types';

export function DecisionPanel({ decisions, zoneId }: { decisions: Decision[], zoneId: string }) {
  const { routes } = useMapStore();

  if (decisions.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center px-4" style={{ color: 'var(--text-muted)' }}>
        <Cpu size={32} className="mb-3 opacity-50" />
        <p className="font-mono text-[12px] tracking-widest mb-2">NO ACTIVE DECISIONS</p>
        <p className="font-sans text-[13px]">The Decision Engine is monitoring this zone. Conditions are currently nominal.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 mb-2">
        <Cpu size={14} style={{ color: 'var(--accent-blue)' }} />
        <span className="font-mono text-[10px] tracking-widest" style={{ color: 'var(--text-muted)' }}>
          AI RECOMMENDATIONS
        </span>
      </div>

      {decisions.map(decision => {
        const isEvacuate = decision.type === 'EVACUATE';
        const isCritical = decision.priority === 'CRITICAL';
        const borderColor = isCritical ? '#FF2D2D' : isEvacuate ? '#FF6B00' : 'var(--border-bright)';
        const route = decision.relatedRouteId ? routes.find(r => r.id === decision.relatedRouteId) : null;
        
        return (
          <div 
            key={decision.id}
            className={`p-4 rounded border tactical-card hud-panel scanline-bg relative angled-cut ${isEvacuate ? 'evacuate-border-pulse' : ''}`}
            style={{ 
              borderColor: isEvacuate ? undefined : 'var(--border)',
              borderLeftWidth: '3px',
              borderLeftColor: borderColor,
              boxShadow: isCritical || isEvacuate ? `0 0 15px ${borderColor}20` : undefined
            }}
          >
            <div className="flex justify-between items-start mb-3">
              <span className="font-mono text-[11px] font-semibold tracking-widest" style={{ color: borderColor }}>
                {decision.type}
              </span>
              <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                {decision.timestamp && !isNaN(decision.timestamp.getTime())
                  ? formatDistanceToNow(decision.timestamp, { addSuffix: true })
                  : 'recently'}
              </span>
            </div>
            
            <p className="font-sans text-[13px] leading-relaxed mb-4" style={{ color: 'var(--text-primary)' }}>
              {decision.message}
            </p>

            {route && (
              <div className="mt-4 pt-4" style={{ borderTop: '1px dashed var(--border)' }}>
                <span className="font-mono text-[10px] tracking-widest mb-2 block" style={{ color: 'var(--text-muted)' }}>
                  RELATED INFRASTRUCTURE
                </span>
                <div className="flex items-start gap-3 p-3 rounded" style={{ backgroundColor: 'var(--bg-base)', border: '1px solid var(--border)' }}>
                  <RouteIcon size={16} color={route.color || '#00B8A0'} className="mt-0.5" />
                  <div>
                    <h4 className="font-mono text-[11px] mb-1" style={{ color: 'var(--text-primary)' }}>{route.name}</h4>
                    <div className="flex items-center gap-2 font-mono text-[10px] mb-1.5">
                      <span style={{ color: route.status === 'OPEN' ? '#00C48C' : '#FF2D2D' }}>{route.status}</span>
                      <span style={{ color: 'var(--text-muted)' }}>·</span>
                      <span style={{ color: 'var(--text-secondary)' }}>Capacity: {route.capacity}</span>
                    </div>
                    <p className="font-sans text-[12px]" style={{ color: 'var(--text-muted)' }}>{route.description}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
