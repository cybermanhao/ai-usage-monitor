export interface ClaudeSession {
  org_id: string;
  email: string;
}

export interface ClaudePlanUsage {
  five_hour_utilization: number;       // 0-100
  five_hour_resets_at: string;         // ISO datetime
  seven_day_utilization: number;       // 0-100
  seven_day_resets_at: string;         // ISO datetime
}
