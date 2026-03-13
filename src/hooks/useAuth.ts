import { useState, useCallback } from 'react';
import * as api from '../services/tauri';

export function useAuth() {
  const [unlocked, setUnlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unlock = useCallback(async (password: string) => {
    setLoading(true);
    setError(null);
    try {
      const success = await api.unlockWithPassword(password);
      if (success) {
        await api.setMasterPassword(password);
        setUnlocked(true);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  return { unlocked, loading, error, unlock };
}
