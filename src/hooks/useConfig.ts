import { useState, useEffect, useCallback } from 'react';
import * as api from '../services/tauri';
import type { AppConfig } from '../types';

const defaultConfig: AppConfig = {
  refresh_interval_secs: 300,
  theme: 'neon-dark',
  local_server_port: 8765,
  cost_alert_threshold: null,
};

export function useConfig() {
  const [config, setConfig] = useState<AppConfig>(defaultConfig);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      const cfg = await api.getConfig();
      setConfig(cfg);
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

  const updateConfig = useCallback(async (newConfig: AppConfig) => {
    await api.updateConfig(newConfig);
    setConfig(newConfig);
  }, []);

  return { config, loading, error, refresh, updateConfig };
}
