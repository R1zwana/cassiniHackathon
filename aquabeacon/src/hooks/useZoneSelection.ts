import { useCallback } from 'react';
import { useMapStore } from '../store/useMapStore';

export function useZoneSelection() {
  const { setSelectedZone, setActiveTab } = useMapStore();

  const selectZone = useCallback(
    (id: string) => {
      setSelectedZone(id);
      setActiveTab('WATER_LEVEL');
    },
    [setSelectedZone, setActiveTab]
  );

  return { selectZone };
}
