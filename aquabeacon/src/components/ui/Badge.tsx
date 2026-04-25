import type { RiskLevel } from '../../types/index';

const RISK_COLORS: Record<RiskLevel, { bg: string; text: string; border: string }> = {
  CRITICAL: { bg: 'rgba(255,45,45,0.15)',  text: '#FF2D2D', border: '#FF2D2D' },
  HIGH:     { bg: 'rgba(255,107,0,0.15)',  text: '#FF6B00', border: '#FF6B00' },
  MEDIUM:   { bg: 'rgba(245,166,35,0.15)', text: '#F5A623', border: '#F5A623' },
  LOW:      { bg: 'rgba(255,214,0,0.1)',  text: '#92400E', border: 'rgba(146,64,14,0.3)' },
  SAFE:     { bg: 'rgba(0,196,140,0.1)',  text: '#065F46', border: 'rgba(6,95,70,0.3)' },
};

interface BadgeProps {
  level: RiskLevel;
  className?: string;
}

export function RiskBadge({ level, className = '' }: BadgeProps) {
  const { bg, text, border } = RISK_COLORS[level];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 font-mono text-[10px] font-semibold tracking-widest rounded ${className}`}
      style={{ backgroundColor: bg, color: text, border: `1px solid ${border}` }}
    >
      {level}
    </span>
  );
}

export function getRiskColor(level: RiskLevel): string {
  return RISK_COLORS[level]?.text ?? '#7A90AA';
}

export function getRiskBorderColor(level: RiskLevel): string {
  return RISK_COLORS[level]?.border ?? '#7A90AA';
}
