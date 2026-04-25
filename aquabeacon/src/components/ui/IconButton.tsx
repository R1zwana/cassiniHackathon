import type { ReactNode, ButtonHTMLAttributes } from 'react';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  children: ReactNode;
  label: string;
}

export function IconButton({ active = false, children, label, className = '', ...props }: IconButtonProps) {
  return (
    <button
      aria-label={label}
      title={label}
      className={`
        relative flex items-center justify-center w-8 h-8 rounded transition-all duration-200
        border focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1A7FD4] hud-panel
        ${active
          ? 'bg-[#1A7FD4]/10 border-[#1A7FD4]/50 text-[#1A7FD4] shadow-[0_0_10px_rgba(26,127,212,0.3)]'
          : 'bg-[#172035]/80 border-[#1E3050] text-[#7A90AA] hover:border-[#2A4070] hover:text-[#E2EAF4]'
        }
        ${className}
      `}
      {...props}
    >
      {active && (
        <span className="absolute top-1 right-1 w-1 h-1 rounded-full bg-[#1A7FD4] shadow-[0_0_4px_#1A7FD4]" />
      )}
      {children}
    </button>
  );
}
