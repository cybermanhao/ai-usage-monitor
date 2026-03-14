import { invoke } from '@tauri-apps/api/core';
import type { ApiKeySummary, Provider, AppConfig, UsageRecord, CodingPlanRemain, ClaudeSession, ClaudePlanUsage } from '../types';

// API Key commands
export async function addApiKey(provider: Provider, label: string, key: string): Promise<string> {
  return invoke('add_api_key', { provider, label, key });
}

export async function listApiKeys(): Promise<ApiKeySummary[]> {
  return invoke('list_api_keys');
}

export async function deleteApiKey(id: string): Promise<void> {
  return invoke('delete_api_key', { id });
}

export async function getApiKey(id: string): Promise<string> {
  return invoke('get_api_key', { id });
}

export async function unlockWithPassword(password: string): Promise<boolean> {
  return invoke('unlock_with_password', { password });
}

export async function setMasterPassword(password: string): Promise<void> {
  return invoke('set_master_password', { password });
}

export async function isInitialized(): Promise<boolean> {
  return invoke('is_initialized');
}

export async function initializeApp(password: string): Promise<void> {
  return invoke('initialize_app', { password });
}

// Config commands
export async function getConfig(): Promise<AppConfig> {
  return invoke('get_config');
}

export async function updateConfig(config: AppConfig): Promise<void> {
  return invoke('update_config', { config });
}

// Usage commands
export async function fetchUsage(
  provider: Provider,
  startDate: string,
  endDate: string
): Promise<UsageRecord[]> {
  return invoke('fetch_usage', { provider, startDate, endDate });
}

export async function fetchAllUsage(
  startDate: string,
  endDate: string
): Promise<Record<string, UsageRecord[]>> {
  return invoke('fetch_all_usage', { startDate, endDate });
}

export async function getCachedUsage(provider: Provider): Promise<UsageRecord[]> {
  return invoke('get_cached_usage', { provider });
}

export async function testApiKey(provider: Provider, apiKey: string): Promise<boolean> {
  return invoke('test_api_key', { provider, apiKey });
}

export async function fetchCodingPlanRemain(): Promise<CodingPlanRemain> {
  return invoke('fetch_coding_plan_remain');
}

// Claude Pro subscription (manual import)
export async function openClaudeAi(): Promise<void> {
  return invoke('open_claude_ai');
}

export async function importSessionKey(sessionKey: string): Promise<ClaudeSession> {
  return invoke('import_session_key', { sessionKey });
}

export async function getClaudeSession(): Promise<ClaudeSession | null> {
  return invoke('get_claude_session');
}

export async function logoutClaude(): Promise<void> {
  return invoke('logout_claude');
}

export async function fetchClaudePlanUsage(): Promise<ClaudePlanUsage> {
  return invoke('fetch_claude_plan_usage');
}

// Export commands
export async function exportWallpaper(outputPath: string): Promise<string> {
  return invoke('export_wallpaper', { outputPath });
}

// Multi-session management
export async function loadSessionsFromFile(): Promise<string[]> {
  return invoke('load_sessions_from_file');
}

export async function switchSession(name: string): Promise<ClaudeSession> {
  return invoke('switch_session', { name });
}

export async function getSteamWorkshopPath(): Promise<string | null> {
  return invoke('get_steam_workshop_path');
}
