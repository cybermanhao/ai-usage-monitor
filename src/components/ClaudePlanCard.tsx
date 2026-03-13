import { useState } from 'react';
import { useClaudePlan } from '../hooks/useClaudePlan';

// 根据利用率返回颜色
function utilizationColor(pct: number): string {
  if (pct >= 85) return '#ff6b6b';
  if (pct >= 60) return '#ffa94d';
  return '#00ff88';
}

// 格式化剩余时间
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

// 圆弧进度条（SVG）
function ArcGauge({ pct, color, size = 80 }: { pct: number; color: string; size?: number }) {
  const r = (size - 10) / 2;
  const cx = size / 2;
  const cy = size / 2;
  // 270° arc (从左下到右下，顶部为起点)
  const angleRange = 270;
  const startAngle = -225; // degrees, 从左下角开始
  const endAngle = startAngle + (angleRange * pct) / 100;

  function polarToXY(deg: number) {
    const rad = (deg * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  }

  const start = polarToXY(startAngle);
  const end = polarToXY(endAngle);
  const largeArc = (angleRange * pct) / 100 > 180 ? 1 : 0;

  // Track (background arc)
  const trackEnd = polarToXY(startAngle + angleRange);
  const trackLarge = angleRange > 180 ? 1 : 0;

  return (
    <svg width={size} height={size} style={{ transform: 'rotate(0deg)' }}>
      {/* Track */}
      <path
        d={`M ${start.x} ${start.y} A ${r} ${r} 0 ${trackLarge} 1 ${trackEnd.x} ${trackEnd.y}`}
        fill="none"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth={8}
        strokeLinecap="round"
      />
      {/* Progress */}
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
      {/* Center text */}
      <text
        x={cx}
        y={cy + 5}
        textAnchor="middle"
        fill="white"
        fontSize={size * 0.22}
        fontWeight={700}
        fontFamily="Inter, system-ui"
      >
        {Math.round(pct)}%
      </text>
    </svg>
  );
}

// 单个额度块
function UsageBlock({
  label,
  sublabel,
  pct,
  resetsAt,
}: {
  label: string;
  sublabel: string;
  pct: number;
  resetsAt: string;
}) {
  const color = utilizationColor(pct);
  const timeLeft = formatTimeLeft(resetsAt);
  const resetDate = new Date(resetsAt).toLocaleString('zh-CN', {
    month: 'numeric', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
      <ArcGauge pct={pct} color={color} size={88} />
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>{label}</div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>{sublabel}</div>
        {/* 进度条 */}
        <div style={{
          height: 6,
          background: 'rgba(255,255,255,0.08)',
          borderRadius: 3,
          overflow: 'hidden',
          marginBottom: 8,
        }}>
          <div style={{
            height: '100%',
            width: `${Math.min(pct, 100)}%`,
            background: color,
            borderRadius: 3,
            boxShadow: `0 0 8px ${color}`,
            transition: 'width 0.5s ease',
          }} />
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

export function ClaudePlanCard() {
  const { session, usage, loading, error, login, logout, refreshUsage, inputSessionKey } = useClaudePlan();
  const [sessionKeyInput, setSessionKeyInput] = useState('');

  const handleImport = async () => {
    if (sessionKeyInput.trim()) {
      await inputSessionKey(sessionKeyInput.trim());
    }
  };

  // 未登录状态
  if (!session) {
    return (
      <div className="card" style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0, marginBottom: 6 }}>Claude Pro Subscription</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: 0 }}>
              Import your sessionKey to monitor Pro usage
            </p>
          </div>
          <button
            className="btn btn-primary"
            onClick={login}
            disabled={loading}
            style={{ whiteSpace: 'nowrap' }}
          >
            {loading ? 'Opening...' : 'Open Claude.ai'}
          </button>
        </div>

        {/* 说明 */}
        <div style={{
          marginTop: 16,
          padding: '12px 16px',
          background: 'rgba(255, 193, 7, 0.1)',
          border: '1px solid rgba(255, 193, 7, 0.3)',
          borderRadius: 8,
          fontSize: 13,
        }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>
            How to get sessionKey:
          </div>
          <ol style={{ margin: 0, paddingLeft: 20, color: 'var(--text-secondary)' }}>
            <li>Click "Open Claude.ai" to open browser</li>
            <li>Login to claude.ai if not already</li>
            <li>Press F12 → Application → Cookies → claude.ai</li>
            <li>Copy the <code>sessionKey</code> value</li>
            <li>Paste below and click Import</li>
          </ol>
        </div>

        {/* 输入框和导入按钮 */}
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <input
            type="text"
            placeholder="Paste sessionKey here..."
            value={sessionKeyInput}
            onChange={(e) => setSessionKeyInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleImport()}
            style={{
              flex: 1,
              padding: '8px 12px',
              borderRadius: 6,
              border: '1px solid var(--border-color)',
              background: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              fontSize: 13,
            }}
          />
          <button
            className="btn btn-secondary"
            onClick={handleImport}
            disabled={loading || !sessionKeyInput.trim()}
          >
            Import
          </button>
        </div>

        {error && (
          <div className="error" style={{ marginTop: 12 }}>
            {error}
          </div>
        )}
      </div>
    );
  }

  // 已登录状态
  return (
    <div className="card" style={{ marginTop: 20 }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
      }}>
        <div>
          <h3 style={{ margin: 0, marginBottom: 4 }}>Claude Pro Subscription</h3>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            <span style={{ color: 'var(--accent-green)' }}>●</span>
            {' '}{session.email}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className="btn btn-secondary"
            style={{ padding: '4px 12px', fontSize: 12 }}
            onClick={refreshUsage}
            disabled={loading}
          >
            {loading ? '...' : 'Refresh'}
          </button>
          <button
            className="btn btn-danger"
            style={{ padding: '4px 12px', fontSize: 12 }}
            onClick={logout}
          >
            Logout
          </button>
        </div>
      </div>

      {error && (
        <div className="error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {loading && !usage && (
        <div style={{ color: 'var(--text-muted)', padding: '20px 0', textAlign: 'center' }}>
          Fetching usage data...
        </div>
      )}

      {usage && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Divider label */}
          <div style={{
            fontSize: 11,
            color: 'var(--text-muted)',
            textTransform: 'uppercase',
            letterSpacing: 1,
          }}>
            Usage Limits
          </div>

          <UsageBlock
            label="Current Window"
            sublabel="5-hour session limit"
            pct={usage.five_hour_utilization}
            resetsAt={usage.five_hour_resets_at}
          />

          <div style={{ borderTop: '1px solid var(--border-color)' }} />

          <UsageBlock
            label="Weekly Limit"
            sublabel="7-day rolling quota"
            pct={usage.seven_day_utilization}
            resetsAt={usage.seven_day_resets_at}
          />
        </div>
      )}
    </div>
  );
}
