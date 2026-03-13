import { useState, useEffect } from 'react';
import type { ClaudeSession, ClaudePlanUsage } from '../../types';
import {
  getClaudeSession,
  fetchClaudePlanUsage,
  logoutClaude,
} from '../../services/tauri';

// Utilization color helper
function utilizationColor(pct: number): string {
  if (pct >= 85) return '#ff6b6b';
  if (pct >= 60) return '#ffa94d';
  return '#00ff88';
}

// Format time left
function formatTimeLeft(resetsAt: string): string {
  const diff = new Date(resetsAt).getTime() - Date.now();
  if (diff <= 0) return 'Resetting...';
  const h = Math.floor(diff / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  if (h > 24) {
    const d = Math.floor(h / 24);
    return `${d}d ${h % 24}h`;
  }
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

// Arc progress gauge
function ArcGauge({ pct, color, size = 80 }: { pct: number; color: string; size?: number }) {
  const r = (size - 10) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const angleRange = 270;
  const startAngle = -225;
  const endAngle = startAngle + (angleRange * pct) / 100;

  function polarToXY(deg: number) {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  const start = polarToXY(startAngle);
  const end = polarToXY(endAngle);
  const largeArc = (angleRange * pct) / 100 > 180 ? 1 : 0;
  const trackEnd = polarToXY(startAngle + angleRange);
  const trackLarge = angleRange > 180 ? 1 : 0;

  return (
    <svg width={size} height={size}>
      <path
        d={`M ${start.x} ${start.y} A ${r} ${r} 0 ${trackLarge} 1 ${trackEnd.x} ${trackEnd.y}`}
        fill="none"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth={8}
        strokeLinecap="round"
      />
      {pct > 0 && (
        <path
          d={`M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`}
          fill="none"
          stroke={color}
          strokeWidth={8}
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 6px ${color})` }}
        />
      )}
      <text x={cx} y={cy + 5} textAnchor="middle" fill="white" fontSize={size * 0.22} fontWeight={700}>
        {Math.round(pct)}%
      </text>
    </svg>
  );
}

// Usage block component
function UsageBlock({ label, sublabel, pct, resetsAt }: { label: string; sublabel: string; pct: number; resetsAt: string }) {
  const color = utilizationColor(pct);
  const timeLeft = formatTimeLeft(resetsAt);

  const resetDate = new Date(resetsAt).toLocaleString('zh-CN', {
    month: 'numeric', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 16 }}>
      <ArcGauge pct={pct} color={color} size={88} />
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>{label}</div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>{sublabel}</div>
        <div style={{ height: 6, background: 'rgba(255,255,255,0.08)', borderRadius: 3, overflow: 'hidden', marginBottom: 8 }}>
          <div style={{ height: '100%', width: `${Math.min(pct, 100)}%`, background: color, borderRadius: 3, boxShadow: `0 0 8px ${color}`, transition: 'width 0.5s ease' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
          <span style={{ color, fontWeight: 600 }}>
            {pct >= 85 ? '⚠ ' : ''}{Math.round(100 - pct)}% remaining
          </span>
          <span style={{ color: 'var(--text-muted)' }}>
            resets in {timeLeft}
          </span>
        </div>
        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
          {resetDate}
        </div>
      </div>
    </div>
  );
}

interface ClaudeProCardProps {
  onNavigateToSettings?: () => void;
}

export function ClaudeProCard({ onNavigateToSettings }: ClaudeProCardProps) {
  const [session, setSession] = useState<ClaudeSession | null>(null);
  const [usage, setUsage] = useState<ClaudePlanUsage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    setError(null);
    setExpired(false);
    try {
      const s = await getClaudeSession();
      setSession(s);
      if (s) {
        const u = await fetchClaudePlanUsage();
        setUsage(u);
      }
    } catch (e) {
      const errMsg = String(e).toLowerCase();
      // Detect session expiration
      if (errMsg.includes('expired') || errMsg.includes('401') || errMsg.includes('unauthorized')) {
        setExpired(true);
      }
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await logoutClaude();
    setSession(null);
    setUsage(null);
  }

  // Not logged in state
  if (!session && !loading) {
    return (
      <div style={{ padding: '20px 0', textAlign: 'center' }}>
        <p style={{ color: 'var(--text-muted)', marginBottom: 12 }}>
          Not logged in to Claude.ai
        </p>
        <button className="btn btn-primary" onClick={onNavigateToSettings}>
          Configure in Settings
        </button>
      </div>
    );
  }

  // Loading state
  if (loading && !usage) {
    return (
      <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading...
      </div>
    );
  }

  // Expired state - session exists but is no longer valid
  if (expired) {
    return (
      <div style={{ padding: '20px 0', textAlign: 'center' }}>
        <p style={{ color: 'var(--accent-pink)', marginBottom: 12 }}>
          Session expired, please re-authenticate
        </p>
        <button className="btn btn-primary" onClick={onNavigateToSettings}>
          Re-authenticate in Settings
        </button>
      </div>
    );
  }

  // Error state (other errors)
  if (error && !usage) {
    return (
      <div style={{ padding: '20px 0' }}>
        <div className="error" style={{ marginBottom: 12 }}>{error}</div>
        <button className="btn btn-secondary" onClick={loadData}>Retry</button>
      </div>
    );
  }

  // Logged in - show usage
  return (
    <div>
      {error && <div className="error" style={{ marginBottom: 12 }}>{error}</div>}

      {usage && (
        <div>
          <UsageBlock
            label="Current Window"
            sublabel="5-hour session limit"
            pct={usage.five_hour_utilization}
            resetsAt={usage.five_hour_resets_at}
          />

          <div style={{ borderTop: '1px solid var(--border-color)', marginTop: 20 }} />

          <UsageBlock
            label="Weekly Limit"
            sublabel="7-day rolling quota"
            pct={usage.seven_day_utilization}
            resetsAt={usage.seven_day_resets_at}
          />
        </div>
      )}

      <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          {session?.email}
        </span>
        <button className="btn btn-danger" style={{ padding: '4px 12px', fontSize: 12 }} onClick={handleLogout}>
          Logout
        </button>
      </div>
    </div>
  );
}
