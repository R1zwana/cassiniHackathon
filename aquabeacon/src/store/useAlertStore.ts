import { create } from 'zustand';
import type { Alert } from '../types';

interface AlertState {
  alerts: Alert[];
  unacknowledgedCount: number;
  setAlerts: (alerts: Alert[]) => void;
  acknowledgeAlert: (id: string) => void;
  addAlert: (alert: Alert) => void;
}

export const useAlertStore = create<AlertState>((set) => ({
  alerts: [],
  unacknowledgedCount: 0,
  setAlerts: (alerts) => set({ alerts, unacknowledgedCount: alerts.filter(a => !a.acknowledged).length }),
  acknowledgeAlert: (id) =>
    set((state) => {
      const alerts = state.alerts.map((a) =>
        a.id === id ? { ...a, acknowledged: true } : a
      );
      return { alerts, unacknowledgedCount: alerts.filter((a) => !a.acknowledged).length };
    }),
  addAlert: (alert) =>
    set((state) => {
      // Avoid duplicates
      if (state.alerts.find(a => a.id === alert.id)) return state;
      const alerts = [alert, ...state.alerts];
      return {
        alerts,
        unacknowledgedCount: alerts.filter((a) => !a.acknowledged).length,
      };
    }),
}));
