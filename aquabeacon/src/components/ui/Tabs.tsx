import type { TabKey } from '../../types/index';

interface Tab { key: TabKey; label: string; }

interface TabsProps {
  tabs: Tab[];
  active: TabKey;
  onChange: (key: TabKey) => void;
}

export function Tabs({ tabs, active, onChange }: TabsProps) {
  return (
    <div className="flex border-b" style={{ borderColor: 'var(--border)' }}>
      {tabs.map((tab) => (
        <button
          key={tab.key}
          id={`tab-${tab.key.toLowerCase()}`}
          onClick={() => onChange(tab.key)}
          className={`
            px-4 py-2.5 font-mono text-[11px] tracking-widest transition-all duration-300 relative
            focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-blue)]
            ${active === tab.key
              ? 'glow-text-data after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:shadow-[0_-2px_10px_rgba(0,181,193,0.5)]'
              : 'hover:bg-black/5'
            }
          `}
          style={{
            color: active === tab.key ? 'var(--text-primary)' : 'var(--text-muted)',
            backgroundColor: active === tab.key ? 'var(--bg-elevated)' : 'transparent',
            '--tw-after-bg': active === tab.key ? 'var(--accent-blue)' : undefined,
          } as React.CSSProperties}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
