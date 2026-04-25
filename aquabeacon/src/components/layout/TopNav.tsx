import { Bell } from 'lucide-react';
import { useRealTimeClock } from '../../hooks/useRealTimeClock';
import { useAlertStore } from '../../store/useAlertStore';

function formatUTC(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}  ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} UTC`;
}

export function TopNav() {
  const now = useRealTimeClock();
  const { unacknowledgedCount } = useAlertStore();

  return (
    <nav
      id="top-nav"
      className="fixed top-0 left-0 right-0 h-14 z-50 flex items-center px-4 gap-6"
      style={{
        background: '#00B5C1',
        backdropFilter: 'blur(8px)',
        borderBottom: '1px solid var(--border)',
      }}
    >
      <div className="flex items-center gap-3 flex-shrink-0">
        <img
          src="/image.png"
          alt="AquaBeacon Logo"
          className="h-12 object-contain"
        />
        <span className="font-mono text-[20px] font-bold tracking-[0.1em]" style={{ color: '#0C2E59' }}>
          AQUABEACON
        </span>
        <div className="flex items-center gap-1.5 ml-2">
          <span className="w-1.5 h-1.5 rounded-full status-dot-live" style={{ backgroundColor: '#0C2E59' }} />
          <span className="font-mono text-[11px] tracking-widest font-semibold" style={{ color: '#0C2E59' }}>LIVE</span>
        </div>
      </div>

      {/* ── Center: Status ───────────────────────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center gap-3 font-mono text-[13px]">
        <span
          id="incident-count"
          className="tracking-widest"
          style={{ color: unacknowledgedCount > 0 ? '#FF2D2D' : '#0C2E59' }}
        >
          {unacknowledgedCount} ACTIVE INCIDENT{unacknowledgedCount !== 1 ? 'S' : ''}
        </span>
        <span style={{ color: 'rgba(12, 46, 89, 0.4)' }}>·</span>
        <span id="live-clock" style={{ color: '#0C2E59' }}>
          {formatUTC(now)}
        </span>
      </div>

      {/* ── Right: Controls ──────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 flex-shrink-0">
        <select id="region-selector" className="dark-select">
          <option value="all">Hungary — All Regions</option>
          <option value="danube">Danube Basin</option>
          <option value="tisza">Tisza Corridor</option>
          <option value="balaton">Balaton Watershed</option>
        </select>

        <button
          id="notification-bell"
          className="relative flex items-center justify-center w-8 h-8 rounded transition-colors hover:bg-black/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1A7FD4]"
          aria-label={`${unacknowledgedCount} unacknowledged alerts`}
        >
          <Bell size={16} style={{ color: '#0C2E59' }} />
          {unacknowledgedCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#FF2D2D] flex items-center justify-center font-mono text-[9px] text-white font-bold">
              {unacknowledgedCount > 9 ? '9+' : unacknowledgedCount}
            </span>
          )}
        </button>

        <div
          id="user-avatar"
          className="w-10 h-10 rounded-full flex items-center justify-center select-none overflow-hidden"
          style={{ background: '#ffffff', border: '1px solid var(--border-bright)' }}
          aria-label="User: Hungary Operations"
        >
          <img src="/logo.png" alt="Profile" className="w-full h-full object-contain p-1" />
        </div>
      </div>
    </nav>
  );
}
