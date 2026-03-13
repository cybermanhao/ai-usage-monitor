import { useState, useEffect, useCallback } from 'react';
import { listen } from '@tauri-apps/api/event';
import type { ClaudeSession, ClaudePlanUsage } from '../types';
import {
  getClaudeSession,
  openClaudeAi,
  importSessionKey,
  logoutClaude,
  fetchClaudePlanUsage,
} from '../services/tauri';

export function useClaudePlan() {
  const [session, setSession] = useState<ClaudeSession | null>(null);
  const [usage, setUsage] = useState<ClaudePlanUsage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 初始化：读取已存储的 session
  useEffect(() => {
    getClaudeSession().then(setSession).catch(() => {});
  }, []);

  // 监听退出事件
  useEffect(() => {
    const unlisten = listen('claude-auth-logout', () => {
      setSession(null);
      setUsage(null);
    });
    return () => { unlisten.then(fn => fn()); };
  }, []);

  // 打开浏览器
  const login = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await openClaudeAi();
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  // 手动导入 sessionKey
  const inputSessionKey = useCallback(async (sessionKey: string) => {
    setLoading(true);
    setError(null);
    try {
      const s = await importSessionKey(sessionKey);
      setSession(s);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await logoutClaude();
    setSession(null);
    setUsage(null);
  }, []);

  const refreshUsage = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchClaudePlanUsage();
      setUsage(data);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  // session 存在时自动拉取数据
  useEffect(() => {
    if (session) refreshUsage();
  }, [session]);

  return { session, usage, loading, error, login, logout, refreshUsage, inputSessionKey };
}
