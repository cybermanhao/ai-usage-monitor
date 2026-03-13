# Dashboard Redesign Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign Dashboard to display providers in groups (Claude.ai, MiniMax, Anthropic, OpenAI) with expandable/collapsible cards, and move sessionKey input to Settings page.

**Architecture:** Create reusable ProviderCard components for each provider type. Dashboard renders a list of provider cards. Settings page adds sessionKey management.

**Tech Stack:** React (Tauri), TypeScript, existing hooks (useClaudePlan, useCodingPlanRemain, useUsageData)

---

## File Structure

### New Files
- `src/components/providers/ProviderCard.tsx` - Expandable/collapsible card wrapper
- `src/components/providers/ClaudeProCard.tsx` - Claude.ai Pro usage display
- `src/components/providers/MiniMaxCard.tsx` - MiniMax Coding Plan display
- `src/components/settings/ClaudeSessionForm.tsx` - SessionKey input for Settings

### Modified Files
- `src/pages/Dashboard.tsx` - Use new provider cards, remove ClaudePlanCard
- `src/pages/Settings.tsx` - Add sessionKey management section
- `src/components/ClaudePlanCard.tsx` - May be removed after migration

---

## Chunk 1: ProviderCard Wrapper Component

### Task 1: Create ProviderCard component

**Files:**
- Create: `src/components/providers/ProviderCard.tsx`

- [ ] **Step 1: Create ProviderCard component**

```tsx
import { useState, ReactNode } from 'react';

interface ProviderCardProps {
  title: string;
  status?: 'connected' | 'disconnected';
  isExpanded: boolean;
  onToggle: () => void;
  children: ReactNode;
}

export function ProviderCard({ title, status, isExpanded, onToggle, children }: ProviderCardProps) {
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div
        onClick={onToggle}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          cursor: 'pointer',
          padding: '12px 0',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 14 }}>
            {isExpanded ? '▼' : '▶'}
          </span>
          <h3 style={{ margin: 0, fontSize: 16 }}>{title}</h3>
          {status && (
            <span style={{
              fontSize: 12,
              color: status === 'connected' ? 'var(--accent-green)' : 'var(--text-muted)',
            }}>
              ● {status === 'connected' ? 'Connected' : 'Not configured'}
            </span>
          )}
        </div>
      </div>
      {isExpanded && <div style={{ paddingBottom: 12 }}>{children}</div>}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/providers/ProviderCard.tsx
git commit -m "feat: add ProviderCard wrapper component"
```

---

## Chunk 2: ClaudeProCard Component

### Task 2: Create ClaudeProCard using existing styles

**Files:**
- Create: `src/components/providers/ClaudeProCard.tsx`
- Reference: `src/components/ClaudePlanCard.tsx` (existing styles to reuse)

- [ ] **Step 1: Copy and adapt ArcGauge and UsageBlock from ClaudePlanCard**

```tsx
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

  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 16 }}>
      <ArcGauge pct={pct} color={color} size={88} />
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>{label}</div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>{sublabel}</div>
        <div style={{ height: 6, background: 'rgba(255,255,255,0.08)', borderRadius: 3, overflow: 'hidden', marginBottom: 8 }}>
          <div style={{ height: '100%', width: `${Math.min(pct, 100)}%`, background: color, borderRadius: 3 }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
          <span style={{ color, fontWeight: 600 }}>{Math.round(100 - pct)}% remaining</span>
          <span style={{ color: 'var(--text-muted)' }}>resets in {timeLeft}</span>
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
```

- [ ] **Step 2: Commit**

```bash
git add src/components/providers/ClaudeProCard.tsx
git commit -m "feat: add ClaudeProCard component"
```

---

## Chunk 3: MiniMaxCard Component

### Task 3: Create MiniMaxCard component

**Files:**
- Create: `src/components/providers/MiniMaxCard.tsx`
- Reference: `src/pages/Dashboard.tsx` (existing MiniMax coding plan display)

- [ ] **Step 1: Create MiniMaxCard component**

```tsx
import { useState, useEffect } from 'react';
import { fetchCodingPlanRemain } from '../../services/tauri';

interface MiniMaxCardProps {
  hasApiKey: boolean;
  onNavigateToSettings?: () => void;
}

export function MiniMaxCard({ hasApiKey, onNavigateToSettings }: MiniMaxCardProps) {
  const [data, setData] = useState<{
    remain_balance: number;
    used_balance: number;
    remain_credit: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (hasApiKey) {
      loadData();
    }
  }, [hasApiKey]);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchCodingPlanRemain();
      setData(result);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  // No API key configured
  if (!hasApiKey) {
    return (
      <div style={{ padding: '20px 0', textAlign: 'center' }}>
        <p style={{ color: 'var(--text-muted)', marginBottom: 12 }}>
          MiniMax API key not configured
        </p>
        <button className="btn btn-primary" onClick={onNavigateToSettings}>
          Configure in Settings
        </button>
      </div>
    );
  }

  // Loading
  if (loading && !data) {
    return (
      <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading...
      </div>
    );
  }

  // Error
  if (error && !data) {
    return (
      <div style={{ padding: '20px 0' }}>
        <div className="error" style={{ marginBottom: 12 }}>{error}</div>
        <button className="btn btn-secondary" onClick={loadData}>Retry</button>
      </div>
    );
  }

  // Show data
  return (
    <div>
      {error && <div className="error" style={{ marginBottom: 12 }}>{error}</div>}

      {data && (
        <div className="grid-3">
          <div>
            <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>Remaining</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--accent-green)' }}>
              ${data.remain_balance.toFixed(2)}
            </div>
          </div>
          <div>
            <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>Used</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--accent-pink)' }}>
              ${data.used_balance.toFixed(2)}
            </div>
          </div>
          <div>
            <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>Credits</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--accent-cyan)' }}>
              {data.remain_credit.toFixed(0)}
            </div>
          </div>
        </div>
      )}

      <div style={{ marginTop: 16, textAlign: 'right' }}>
        <button className="btn btn-secondary" style={{ padding: '4px 12px', fontSize: 12 }} onClick={loadData} disabled={loading}>
          {loading ? '...' : 'Refresh'}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/providers/MiniMaxCard.tsx
git commit -m "feat: add MiniMaxCard component"
```

---

## Chunk 4: Settings Page - SessionKey Management

### Task 4: Add sessionKey input to Settings page

**Files:**
- Modify: `src/pages/Settings.tsx`
- Create: `src/components/settings/ClaudeSessionForm.tsx`

- [ ] **Step 1: Create ClaudeSessionForm component**

```tsx
import { useState } from 'react';
import { importSessionKey, openClaudeAi } from '../../services/tauri';
import type { ClaudeSession } from '../../types';

interface ClaudeSessionFormProps {
  existingSession: ClaudeSession | null;
  onSessionUpdate: (session: ClaudeSession | null) => void;
}

export function ClaudeSessionForm({ existingSession, onSessionUpdate }: ClaudeSessionFormProps) {
  const [sessionKeyInput, setSessionKeyInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleImport = async () => {
    if (!sessionKeyInput.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const session = await importSessionKey(sessionKeyInput.trim());
      onSessionUpdate(session);
      setSessionKeyInput('');
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  const handleOpenBrowser = async () => {
    await openClaudeAi();
  };

  // Already logged in
  if (existingSession) {
    return (
      <div>
        <div style={{ padding: '12px 16px', background: 'rgba(0,255,136,0.1)', borderRadius: 8, marginBottom: 12 }}>
          <div style={{ color: 'var(--accent-green)', fontWeight: 600, marginBottom: 4 }}>
            ● Connected
          </div>
          <div style={{ fontSize: 13 }}>{existingSession.email}</div>
        </div>
        <button className="btn btn-secondary" onClick={handleOpenBrowser}>
          Open Claude.ai
        </button>
      </div>
    );
  }

  // Not logged in - show form
  return (
    <div>
      <div style={{
        marginTop: 16,
        padding: '12px 16px',
        background: 'rgba(255, 193, 7, 0.1)',
        border: '1px solid rgba(255, 193, 7, 0.3)',
        borderRadius: 8,
        fontSize: 13,
      }}>
        <div style={{ fontWeight: 600, marginBottom: 8 }}>How to get sessionKey:</div>
        <ol style={{ margin: 0, paddingLeft: 20, color: 'var(--text-secondary)' }}>
          <li>Click "Open Claude.ai" to open browser</li>
          <li>Login to claude.ai if not already</li>
          <li>Press F12 → Application → Cookies → claude.ai</li>
          <li>Copy the <code>sessionKey</code> value</li>
          <li>Paste below and click Import</li>
        </ol>
      </div>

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
        <button className="btn btn-primary" onClick={handleImport} disabled={loading || !sessionKeyInput.trim()}>
          Import
        </button>
      </div>

      {error && <div className="error" style={{ marginTop: 12 }}>{error}</div>}

      <div style={{ marginTop: 12 }}>
        <button className="btn btn-secondary" onClick={handleOpenBrowser}>
          Open Claude.ai
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Modify Settings.tsx to include sessionKey section**

```tsx
import { useState, useEffect } from 'react';
import { useApiKeys } from '../hooks/useApiKeys';
import { ApiKeyForm } from '../components/settings/ApiKeyForm';
import { ApiKeyList } from '../components/settings/ApiKeyList';
import { ClaudeSessionForm } from '../components/settings/ClaudeSessionForm';
import { getClaudeSession } from '../services/tauri';
import type { ClaudeSession } from '../types';

export function Settings() {
  const { keys, addKey, deleteKey } = useApiKeys();
  const [claudeSession, setClaudeSession] = useState<ClaudeSession | null>(null);

  useEffect(() => {
    getClaudeSession().then(setClaudeSession).catch(() => {});
  }, []);

  const handleAddKey = async (data: { provider: string; label: string; key: string }) => {
    await addKey(data.provider as any, data.label, data.key);
  };

  return (
    <div>
      <h1 className="page-title">Settings</h1>
      <p className="page-subtitle">Manage your API keys and application settings</p>

      {/* Claude.ai Session Section */}
      <div className="card" style={{ marginBottom: 24 }}>
        <h2 style={{ marginBottom: 16, fontSize: 18 }}>Claude.ai Pro</h2>
        <ClaudeSessionForm existingSession={claudeSession} onSessionUpdate={setClaudeSession} />
      </div>

      <div className="grid-2">
        <div>
          <h2 style={{ marginBottom: 16, fontSize: 18 }}>API Keys</h2>
          <ApiKeyList keys={keys} onDelete={deleteKey} />
        </div>

        <div>
          <h2 style={{ marginBottom: 16, fontSize: 18 }}>Add New Key</h2>
          <ApiKeyForm onSubmit={handleAddKey} />
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/settings/ClaudeSessionForm.tsx src/pages/Settings.tsx
git commit -m "feat: add sessionKey management to Settings page"
```

---

## Chunk 5: Dashboard Redesign

### Task 5: Update Dashboard to use new provider cards

**Files:**
- Modify: `src/pages/Dashboard.tsx`

- [ ] **Step 1: Update Dashboard component**

```tsx
import { useState, useEffect } from 'react';
import { useApiKeys } from '../hooks/useApiKeys';
import { useUsageData, useCodingPlanRemain } from '../hooks/useUsageData';
import { ProviderCard } from '../components/providers/ProviderCard';
import { ClaudeProCard } from '../components/providers/ClaudeProCard';
import { MiniMaxCard } from '../components/providers/MiniMaxCard';
import { useNavigate } from 'react-router-dom';
import { getClaudeSession } from '../services/tauri';
import type { ClaudeSession } from '../types';

function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
  return n.toString();
}

export function Dashboard() {
  const navigate = useNavigate();
  const { keys } = useApiKeys();
  const { data, loading, error, refresh } = useUsageData();
  const [session, setSession] = useState<ClaudeSession | null>(null);

  useEffect(() => {
    getClaudeSession().then(setSession).catch(() => {});
  }, []);

  // Expand state for each provider
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    claudeai: true,  // Default expanded
    minimax: true,  // Default expanded
    anthropic: false,
    openai: false,
  });

  const toggleExpand = (provider: string) => {
    setExpanded(prev => ({ ...prev, [provider]: !prev[provider] }));
  };

  // Check if providers have data
  const hasClaudePro = true; // Always show, handled by component
  const hasMiniMax = keys.some(k => k.provider === 'minimax');
  const hasAnthropic = keys.some(k => k.provider === 'anthropic');
  const hasOpenAI = keys.some(k => k.provider === 'openai');

  // Calculate usage totals for API providers
  const today = new Date().toISOString().split('T')[0];

  const getProviderUsage = (provider: string) => {
    const records = data[provider] || [];
    const totalTokens = records.reduce((sum, r) => sum + r.tokens_input + r.tokens_output, 0);
    const todayRecords = records.filter(r => r.date === today);
    const todayTokens = todayRecords.reduce((sum, r) => sum + r.tokens_input + r.tokens_output, 0);
    return { totalTokens, todayTokens, hasData: records.length > 0 };
  };

  const anthropicUsage = getProviderUsage('anthropic');
  const openaiUsage = getProviderUsage('openai');

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Monitor your AI usage in real-time</p>
        </div>
        <button className="btn btn-secondary" onClick={refresh} disabled={loading}>
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="error" style={{ marginBottom: 20 }}>
          Error: {error}
        </div>
      )}

      {/* Claude.ai Pro */}
      <ProviderCard
        title="Claude.ai (Pro)"
        status={session ? 'connected' : 'disconnected'}
        isExpanded={expanded['claudeai']}
        onToggle={() => toggleExpand('claudeai')}
      >
        <ClaudeProCard onNavigateToSettings={() => navigate('/settings')} />
      </ProviderCard>

      {/* MiniMax Coding Plan */}
      {hasMiniMax && (
        <ProviderCard
          title="MiniMax Coding Plan"
          status="connected"
          isExpanded={expanded['minimax']}
          onToggle={() => toggleExpand('minimax')}
        >
          <MiniMaxCard hasApiKey={true} onNavigateToSettings={() => navigate('/settings')} />
        </ProviderCard>
      )}

      {/* Anthropic API */}
      {hasAnthropic && (
        <ProviderCard
          title="Anthropic (API)"
          status="connected"
          isExpanded={expanded['anthropic']}
          onToggle={() => toggleExpand('anthropic')}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <span>Total: {formatNumber(anthropicUsage.totalTokens)}</span>
              <span style={{ color: 'var(--text-muted)' }}>
                {anthropicUsage.todayTokens > 0 ? `Today: ${formatNumber(anthropicUsage.todayTokens)}` : 'No usage today'}
              </span>
            </div>
          </div>
        </ProviderCard>
      )}

      {/* OpenAI API */}
      {hasOpenAI && (
        <ProviderCard
          title="OpenAI (API)"
          status="connected"
          isExpanded={expanded['openai']}
          onToggle={() => toggleExpand('openai')}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <span>Total: {formatNumber(openaiUsage.totalTokens)}</span>
              <span style={{ color: 'var(--text-muted)' }}>
                {openaiUsage.todayTokens > 0 ? `Today: ${formatNumber(openaiUsage.todayTokens)}` : 'No usage today'}
              </span>
            </div>
          </div>
        </ProviderCard>
      )}

      {keys.length === 0 && (
        <div className="card" style={{ marginTop: 20 }}>
          <div className="empty-state">
            <h3>No API Keys Configured</h3>
            <p>Add your first API key in Settings to start monitoring usage</p>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/pages/Dashboard.tsx
git commit -m "feat: redesign Dashboard with provider cards"
```

---

## Chunk 6: Final Integration

### Task 6: Verify and clean up

**Files:**
- Remove: `src/components/ClaudePlanCard.tsx` (if no longer needed)

- [ ] **Step 1: Check if ClaudePlanCard is still used anywhere**

```bash
grep -r "ClaudePlanCard" src/
```

If not used, remove it:

```bash
git rm src/components/ClaudePlanCard.tsx
git commit -m "refactor: remove unused ClaudePlanCard component"
```

- [ ] **Step 2: Test the application**

Run the app and verify:
1. Dashboard shows provider cards
2. Claude.ai Pro card shows usage when logged in
3. MiniMax card shows coding plan when API key configured
4. Clicking Settings shows sessionKey input
5. Expand/collapse works correctly

- [ ] **Step 3: Final commit**

```bash
git add .
git commit -m "feat: complete Dashboard redesign"
```

---

## Plan Complete

**Saved to:** `docs/superpowers/plans/2026-03-13-dashboard-redesign-plan.md`

Ready to execute?
