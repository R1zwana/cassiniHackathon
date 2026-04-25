import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, AlertCircle, X } from 'lucide-react';
import { useMapStore } from '../../store/useMapStore';

export function AlertBanner() {
  const { alertBanner, setAlertBanner } = useMapStore();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (alertBanner) {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setAlertBanner(null), 8000);
    }
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [alertBanner, setAlertBanner]);

  const isCritical = alertBanner?.severity === 'CRITICAL';
  const bgColor = isCritical ? 'rgba(255,45,45,0.92)' : 'rgba(255,107,0,0.92)';
  const Icon = isCritical ? AlertTriangle : AlertCircle;

  return (
    <AnimatePresence>
      {alertBanner && (
        <motion.div
          initial={{ y: -60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -60, opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          style={{ backgroundColor: bgColor, backdropFilter: 'blur(8px)' }}
          className="absolute top-0 left-0 right-0 z-50 flex items-center gap-3 px-4 py-2.5 shadow-panel"
        >
          <Icon size={16} className="text-white flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <span className="font-mono text-[11px] text-white/70 tracking-widest mr-2">
              {alertBanner.zoneName.toUpperCase()}
            </span>
            <span className="font-sans text-[13px] text-white truncate">
              {alertBanner.message}
            </span>
          </div>
          <button
            onClick={() => setAlertBanner(null)}
            className="text-white/80 hover:text-white transition-colors flex-shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white rounded"
            aria-label="Dismiss alert"
          >
            <X size={16} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
