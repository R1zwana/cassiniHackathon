import { StatusDot } from '../ui/StatusDot';
import { useMapStore } from '../../store/useMapStore';
import { format } from 'date-fns';

export function StatusBar() {
  const { lastRefreshTime } = useMapStore();
  const now = new Date();
  const syncTime = `${String(now.getUTCHours()).padStart(2,'0')}:${String(now.getUTCMinutes()).padStart(2,'0')} UTC`;
  const lastSync = lastRefreshTime
    ? `synced ${format(new Date(lastRefreshTime), 'HH:mm')} UTC`
    : 'connecting...';

  return (
    <footer
      id="status-bar"
      className="fixed bottom-0 left-0 right-0 h-10 z-50 flex items-center px-4 gap-6"
      style={{
        background: 'var(--bg-surface)',
        borderTop: '1px solid var(--border)',
      }}
    >
      {/* ── Left: Data sources ──────────────────────────────────────────────── */}
      <div className="flex items-center gap-3">
        {[
          { label: 'COPERNICUS EMS',  sync: lastSync,   active: !!lastRefreshTime, stale: false },
          { label: 'EFAS FORECAST',   sync: 'synthetic', active: true, stale: false },
          { label: 'SENSOR NETWORK',  sync: lastSync,   active: !!lastRefreshTime, stale: false },
        ].map(({ label, sync, active, stale }) => (
          <div
            key={label}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}
          >
            <StatusDot active={active} stale={stale} />
            <span className="font-mono text-[10px] tracking-widest" style={{ color: 'var(--text-secondary)' }}>
              {label}
            </span>
            <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
              {sync}
            </span>
          </div>
        ))}
      </div>

      {/* ── Center: System ID ────────────────────────────────────────────────── */}
      <div className="flex-1 text-center font-mono text-[10px] tracking-widest" style={{ color: 'var(--text-muted)' }}>
        AQUABEACON · 11TH CASSINI HACKATHON 2026 · EU SPACE FOR WATER · HUNGARY
      </div>

      {/* ── Right: Metrics ──────────────────────────────────────────────────── */}
      <div className="flex items-center gap-4 font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
        <span>BACKEND <span style={{ color: 'var(--risk-safe)' }}>:3001</span></span>
        <span style={{ color: 'var(--border-bright)' }}>|</span>
        <span>WS <span style={{ color: lastRefreshTime ? 'var(--risk-safe)' : 'var(--risk-critical)' }}>
          {lastRefreshTime ? 'CONNECTED' : 'CONNECTING'}
        </span></span>
        <span style={{ color: 'var(--border-bright)' }}>|</span>
        <span>SYNC {syncTime}</span>
      </div>
    </footer>
  );
}
