import { formatDistanceToNow } from 'date-fns';
import { AlertTriangle, AlertCircle } from 'lucide-react';
import type { Alert } from '../../types/index';
import { useZoneSelection } from '../../hooks/useZoneSelection';
import { useAlertStore } from '../../store/useAlertStore';

interface AlertCardProps {
  alert: Alert;
}

export function AlertCard({ alert }: AlertCardProps) {
  const { selectZone } = useZoneSelection();
  const { acknowledgeAlert } = useAlertStore();

  const isCritical = alert.severity === 'CRITICAL';
  const Icon = isCritical ? AlertTriangle : AlertCircle;
  const borderColor = isCritical ? 'rgba(255,45,45,0.4)' : 'rgba(255,107,0,0.4)';
  const hoverBorderColor = isCritical ? '#FF2D2D' : '#FF6B00';
  const bgColor = isCritical ? 'rgba(255,45,45,0.05)' : 'rgba(255,107,0,0.05)';

  return (
    <div
      onClick={() => selectZone(alert.zoneId)}
      className="p-3 m-2 rounded cursor-pointer transition-colors"
      style={{
        backgroundColor: 'var(--bg-card)',
        borderLeft: `3px solid ${hoverBorderColor}`,
        borderTop: '1px solid var(--border)',
        borderRight: '1px solid var(--border)',
        borderBottom: '1px solid var(--border)',
      }}
      onMouseEnter={(e) => (e.currentTarget.style.borderColor = hoverBorderColor)}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderTopColor = 'var(--border)';
        e.currentTarget.style.borderRightColor = 'var(--border)';
        e.currentTarget.style.borderBottomColor = 'var(--border)';
      }}
    >
      <div className="flex items-start gap-2.5 mb-2">
        <Icon size={14} color={hoverBorderColor} className="mt-0.5 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-center mb-1">
            <span className="font-mono text-[10px] tracking-widest truncate" style={{ color: 'var(--text-primary)' }}>
              {alert.zoneName.toUpperCase()}
            </span>
            <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
              {formatDistanceToNow(alert.timestamp, { addSuffix: true })}
            </span>
          </div>
          <p className="font-sans text-[12px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {alert.message}
          </p>
        </div>
      </div>
      
      {!alert.acknowledged && (
        <div className="mt-2 flex justify-end">
          <button
            onClick={(e) => {
              e.stopPropagation();
              acknowledgeAlert(alert.id);
            }}
            className="font-mono text-[10px] px-2.5 py-1 rounded transition-colors focus:outline-none focus-visible:ring-2"
            style={{
              color: 'var(--text-primary)',
              backgroundColor: 'var(--bg-base)',
              border: '1px solid var(--border)'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--border)')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-base)')}
          >
            ACKNOWLEDGE
          </button>
        </div>
      )}
    </div>
  );
}
