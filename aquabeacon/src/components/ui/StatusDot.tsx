interface StatusDotProps {
  active?: boolean;
  stale?: boolean;
  className?: string;
}

export function StatusDot({ active = true, stale = false, className = '' }: StatusDotProps) {
  const color = stale ? '#FFD600' : active ? '#00C48C' : '#FF2D2D';
  return (
    <span
      className={`inline-block w-1.5 h-1.5 rounded-full ${active && !stale ? 'status-dot-live' : ''} ${className}`}
      style={{ backgroundColor: color, flexShrink: 0 }}
    />
  );
}
