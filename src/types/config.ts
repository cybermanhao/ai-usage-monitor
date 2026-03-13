export type Theme = 'neon-dark' | 'sakura' | 'cyber';

export interface AppConfig {
  refresh_interval_secs: number;
  theme: Theme;
  local_server_port: number;
  cost_alert_threshold: number | null;
}
