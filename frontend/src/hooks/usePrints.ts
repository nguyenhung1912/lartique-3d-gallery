import { useCallback, useEffect, useState } from 'react';
import { printApi, PrintFilters } from '../api/printApi.js';
import { PRINTS, PrintItem } from '../data/prints.js';

export function usePrints(filters?: PrintFilters) {
  const [prints, setPrints] = useState<readonly PrintItem[]>(PRINTS);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isBackendConnected, setIsBackendConnected] = useState<boolean>(false);

  const fetchPrints = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await printApi.getAll(filters);
      setPrints(data);
      setIsBackendConnected(true);
    } catch (err) {
      console.warn(
        'Backend not reachable or returned error; using offline catalog:',
        err,
      );
      setPrints(PRINTS);
      setIsBackendConnected(false);
      setError(err instanceof Error ? err.message : 'Error fetching prints');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchPrints();
  }, [fetchPrints]);

  return {
    prints,
    loading,
    error,
    isBackendConnected,
    refetch: fetchPrints,
  };
}
