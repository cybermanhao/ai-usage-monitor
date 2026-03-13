import { useState, useEffect, useCallback } from 'react';
import * as api from '../services/tauri';
import type { ApiKeySummary, Provider } from '../types';

export function useApiKeys() {
  const [keys, setKeys] = useState<ApiKeySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      const list = await api.listApiKeys();
      setKeys(list);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const addKey = useCallback(async (provider: Provider, label: string, key: string) => {
    await api.addApiKey(provider, label, key);
    await refresh();
  }, [refresh]);

  const deleteKey = useCallback(async (id: string) => {
    await api.deleteApiKey(id);
    await refresh();
  }, [refresh]);

  return { keys, loading, error, refresh, addKey, deleteKey };
}
