import { useState } from 'react';
import { TrendingUp, TrendingDown, Minus, ChevronDown } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { RiskBadge, getRiskBorderColor } from '../ui/Badge';
import { AlertCard } from '../sidebar/AlertCard';
import { ZoneCard } from '../sidebar/ZoneCard';
import { useAlertStore } from '../../store/useAlertStore';
import { useMapStore } from '../../store/useMapStore';

export function LeftSidebar() {
  const [zonesOpen, setZonesOpen] = useState(true);
  const [alertsOpen, setAlertsOpen] = useState(true);
  const { alerts } = useAlertStore();
  const { zones } = useMapStore();
  const activeAlerts = alerts.filter((a) => !a.acknowledged);

  return (
    <aside
      id="left-sidebar"
      className="fixed left-0 top-14 bottom-10 w-72 z-30 overflow-y-auto flex flex-col"
      style={{ background: 'var(--bg-surface)', borderRight: '1px solid var(--border)' }}
    >
      {/* ── Panel A: Monitored Zones ─────────────────────────────────────────── */}
      <div>
        <button
          id="zones-panel-toggle"
          onClick={() => setZonesOpen((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-3 hover:bg-[var(--bg-elevated)] transition-colors focus:outline-none"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <span className="font-mono text-[11px] tracking-widest" style={{ color: 'var(--text-secondary)' }}>
            MONITORED ZONES
          </span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>{zones.length}</span>
            <ChevronDown
              size={12}
              style={{ color: 'var(--text-muted)', transform: zonesOpen ? 'rotate(0deg)' : 'rotate(-90deg)', transition: 'transform 0.2s' }}
            />
          </div>
        </button>

        {zonesOpen && (
          <div className="flex flex-col">
            {zones.length === 0 ? (
              // Loading skeleton
              [1,2,3].map(i => (
                <div key={i} className="px-4 py-3 border-b" style={{ borderBottomColor: 'var(--border)' }}>
                  <div className="flex justify-between items-start mb-3">
                    <div className="h-2.5 w-32 rounded animate-pulse" style={{ background: 'var(--bg-elevated)' }} />
                    <div className="h-4 w-14 rounded animate-pulse" style={{ background: 'var(--bg-elevated)' }} />
                  </div>
                  <div className="h-5 w-20 rounded animate-pulse" style={{ background: 'var(--bg-elevated)' }} />
                </div>
              ))
            ) : (
              zones.map((zone) => (
                <ZoneCard key={zone.id} zone={zone} />
              ))
            )}
          </div>
        )}
      </div>

      {/* ── Panel B: Active Alerts ───────────────────────────────────────────── */}
      <div>
        <button
          id="alerts-panel-toggle"
          onClick={() => setAlertsOpen((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-3 hover:bg-[var(--bg-elevated)] transition-colors focus:outline-none"
          style={{ borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}
        >
          <span className="font-mono text-[11px] tracking-widest" style={{ color: 'var(--text-secondary)' }}>
            ACTIVE ALERTS
          </span>
          <div className="flex items-center gap-2">
            {activeAlerts.length > 0 && (
              <span
                className="font-mono text-[10px] px-1.5 py-0.5 rounded"
                style={{ background: 'rgba(255,45,45,0.15)', color: 'var(--risk-critical)', border: '1px solid #FF2D2D' }}
              >
                {activeAlerts.length}
              </span>
            )}
            <ChevronDown
              size={12}
              style={{ color: 'var(--text-muted)', transform: alertsOpen ? 'rotate(0deg)' : 'rotate(-90deg)', transition: 'transform 0.2s' }}
            />
          </div>
        </button>

        {alertsOpen && (
          <div className="flex flex-col">
            {activeAlerts.length === 0 && (
              <div className="px-4 py-6 text-center font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                NO ACTIVE ALERTS
              </div>
            )}
            {activeAlerts.map((alert) => (
              <AlertCard key={alert.id} alert={alert} />
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
