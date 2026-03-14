import { useState, useEffect } from 'react';
import { useApiKeys } from '../hooks/useApiKeys';
import { useUsageData } from '../hooks/useUsageData';
import { ProviderCard } from '../components/providers/ProviderCard';
import { ClaudeProCard } from '../components/providers/ClaudeProCard';
import { MiniMaxCard } from '../components/providers/MiniMaxCard';
import { getClaudeSession } from '../services/tauri';

function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
  return n.toString();
}

export function Dashboard() {
  const { keys } = useApiKeys();
  const { data, loading, error, refresh } = useUsageData();

  // Get today's date string
  const today = new Date().toISOString().split('T')[0];

  // Check for provider API keys
  const hasAnthropicKey = keys.some(k => (k.provider as string).toLowerCase() === 'anthropic');
  const hasOpenAIKey = keys.some(k => (k.provider as string).toLowerCase() === 'openai');
  const hasMiniMaxKey = keys.some(k => (k.provider as string).toLowerCase() === 'minimax');

  // Check for Claude.ai session
  const [hasClaudeSession, setHasClaudeSession] = useState(false);

  useEffect(() => {
    async function checkSession() {
      try {
        const session = await getClaudeSession();
        setHasClaudeSession(!!session);
      } catch {
        setHasClaudeSession(false);
      }
    }
    checkSession();
  }, []);

  // Expand/collapse state for each provider
  const [expandedProviders, setExpandedProviders] = useState<Record<string, boolean>>({
    claude: true, // Default expanded
    minimax: true, // Default expanded (if has key)
    anthropic: false, // Default collapsed
    openai: false, // Default collapsed
  });

  // Update default expand state when MiniMax key status changes
  useEffect(() => {
    setExpandedProviders(prev => ({
      ...prev,
      minimax: hasMiniMaxKey ? true : prev.minimax,
    }));
  }, [hasMiniMaxKey]);

  const toggleProvider = (provider: string) => {
    setExpandedProviders(prev => ({
      ...prev,
      [provider]: !prev[provider],
    }));
  };

  // Calculate totals by provider
  const providerStats = keys.map(key => {
    const records = data[key.provider] || [];
    const totalInput = records.reduce((sum, r) => sum + r.tokens_input, 0);
    const totalOutput = records.reduce((sum, r) => sum + r.tokens_output, 0);
    const totalTokens = totalInput + totalOutput;

    // Today's usage
    const todayRecords = records.filter(r => r.date === today);
    const todayInput = todayRecords.reduce((sum, r) => sum + r.tokens_input, 0);
    const todayOutput = todayRecords.reduce((sum, r) => sum + r.tokens_output, 0);
    const todayTokens = todayInput + todayOutput;

    // Group by model
    const modelMap = new Map<string, { input: number; output: number }>();
    records.forEach(r => {
      const existing = modelMap.get(r.model) || { input: 0, output: 0 };
      modelMap.set(r.model, {
        input: existing.input + r.tokens_input,
        output: existing.output + r.tokens_output,
      });
    });

    const models = Array.from(modelMap.entries()).map(([model, stats]) => ({
      model,
      input: stats.input,
      output: stats.output,
      total: stats.input + stats.output,
    })).sort((a, b) => b.total - a.total);

    return {
      key,
      totalTokens,
      todayTokens,
      todayInput,
      todayOutput,
      models,
      hasData: records.length > 0,
    };
  });

  const getProviderStats = (provider: string) => providerStats.find(
    p => (p.key.provider as string).toLowerCase() === provider.toLowerCase()
  );

  const totalWeeklyTokens = providerStats.reduce((sum, p) => sum + p.totalTokens, 0);
  const totalTodayTokens = providerStats.reduce((sum, p) => sum + p.todayTokens, 0);

  // Determine connection status for API providers
  const getAnthropicStatus = (): 'connected' | 'disconnected' | undefined => {
    if (!hasAnthropicKey) return 'disconnected';
    const stats = getProviderStats('anthropic');
    return stats?.hasData ? 'connected' : 'disconnected';
  };

  const getOpenAIStatus = (): 'connected' | 'disconnected' | undefined => {
    if (!hasOpenAIKey) return 'disconnected';
    const stats = getProviderStats('openai');
    return stats?.hasData ? 'connected' : 'disconnected';
  };

  // Render inline content for Anthropic API
  const renderAnthropicContent = () => {
    const stats = getProviderStats('anthropic');
    if (!stats) return null;

    return (
      <div>
        {error && <div className="error" style={{ marginBottom: 10 }}>Error: {error}</div>}

        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16
        }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 600 }}>
              {loading ? '...' : formatNumber(stats.totalTokens)}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {stats.todayTokens > 0
                ? `${formatNumber(stats.todayTokens)} today`
                : 'No usage today'}
            </div>
          </div>
          <button className="btn btn-secondary" onClick={refresh} disabled={loading} style={{ padding: '4px 12px', fontSize: 12 }}>
            {loading ? '...' : 'Refresh'}
          </button>
        </div>

        {stats.hasData && stats.models.length > 0 && (
          <div>
            <div style={{
              fontSize: 12,
              color: 'var(--text-muted)',
              marginBottom: 8,
              textTransform: 'uppercase',
              letterSpacing: 0.5
            }}>
              By Model
            </div>
            {stats.models.slice(0, 5).map(m => (
              <div key={m.model} style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 0',
                borderBottom: '1px solid var(--border-color)'
              }}>
                <div>
                  <div style={{ fontWeight: 500, fontSize: 13 }}>{m.model}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    In: {formatNumber(m.input)} / Out: {formatNumber(m.output)}
                  </div>
                </div>
                <div style={{ fontWeight: 600, color: 'var(--accent-pink)' }}>
                  {formatNumber(m.total)}
                </div>
              </div>
            ))}
            {stats.models.length > 5 && (
              <div style={{
                fontSize: 12,
                color: 'var(--text-muted)',
                paddingTop: 8,
                textAlign: 'center'
              }}>
                +{stats.models.length - 5} more models
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // Render inline content for OpenAI API
  const renderOpenAIContent = () => {
    const stats = getProviderStats('openai');
    if (!stats) return null;

    return (
      <div>
        {error && <div className="error" style={{ marginBottom: 10 }}>Error: {error}</div>}

        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16
        }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 600 }}>
              {loading ? '...' : formatNumber(stats.totalTokens)}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {stats.todayTokens > 0
                ? `${formatNumber(stats.todayTokens)} today`
                : 'No usage today'}
            </div>
          </div>
          <button className="btn btn-secondary" onClick={refresh} disabled={loading} style={{ padding: '4px 12px', fontSize: 12 }}>
            {loading ? '...' : 'Refresh'}
          </button>
        </div>

        {stats.hasData && stats.models.length > 0 && (
          <div>
            <div style={{
              fontSize: 12,
              color: 'var(--text-muted)',
              marginBottom: 8,
              textTransform: 'uppercase',
              letterSpacing: 0.5
            }}>
              By Model
            </div>
            {stats.models.slice(0, 5).map(m => (
              <div key={m.model} style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 0',
                borderBottom: '1px solid var(--border-color)'
              }}>
                <div>
                  <div style={{ fontWeight: 500, fontSize: 13 }}>{m.model}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    In: {formatNumber(m.input)} / Out: {formatNumber(m.output)}
                  </div>
                </div>
                <div style={{ fontWeight: 600, color: 'var(--accent-pink)' }}>
                  {formatNumber(m.total)}
                </div>
              </div>
            ))}
            {stats.models.length > 5 && (
              <div style={{
                fontSize: 12,
                color: 'var(--text-muted)',
                paddingTop: 8,
                textAlign: 'center'
              }}>
                +{stats.models.length - 5} more models
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Monitor your AI API usage in real-time</p>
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

      {/* Summary Cards - only show if any providers are configured */}
      {keys.length > 0 || hasClaudeSession || hasMiniMaxKey ? (
        <div className="grid-3">
          <div className="card">
            <div style={{ color: 'var(--text-muted)', marginBottom: 8, fontSize: 14 }}>
              Today's Session
            </div>
            <div style={{ fontSize: 32, fontWeight: 700, color: 'var(--accent-cyan)' }}>
              {loading ? '...' : formatNumber(totalTodayTokens)}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              tokens
            </div>
          </div>
          <div className="card">
            <div style={{ color: 'var(--text-muted)', marginBottom: 8, fontSize: 14 }}>
              This Week
            </div>
            <div style={{ fontSize: 32, fontWeight: 700, color: 'var(--accent-pink)' }}>
              {loading ? '...' : formatNumber(totalWeeklyTokens)}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              tokens (7 days)
            </div>
          </div>
          <div className="card">
            <div style={{ color: 'var(--text-muted)', marginBottom: 8, fontSize: 14 }}>
              API Providers
            </div>
            <div style={{ fontSize: 32, fontWeight: 700, color: 'var(--accent-green)' }}>
              {keys.length}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              configured
            </div>
          </div>
        </div>
      ) : null}

      {/* Claude.ai Pro - always show */}
      <ProviderCard
        title="Claude.ai (Pro)"
        status={hasClaudeSession ? 'connected' : 'disconnected'}
        isExpanded={expandedProviders.claude}
        onToggle={() => toggleProvider('claude')}
      >
        <ClaudeProCard />
      </ProviderCard>

      {/* MiniMax Coding Plan - show if has key */}
      {hasMiniMaxKey && (
        <ProviderCard
          title="MiniMax Coding Plan"
          status="connected"
          isExpanded={expandedProviders.minimax}
          onToggle={() => toggleProvider('minimax')}
        >
          <MiniMaxCard hasApiKey={hasMiniMaxKey} />
        </ProviderCard>
      )}

      {/* Anthropic API - show if has key */}
      {hasAnthropicKey && (
        <ProviderCard
          title="Anthropic (API)"
          status={getAnthropicStatus()}
          isExpanded={expandedProviders.anthropic}
          onToggle={() => toggleProvider('anthropic')}
        >
          {renderAnthropicContent()}
        </ProviderCard>
      )}

      {/* OpenAI API - show if has key */}
      {hasOpenAIKey && (
        <ProviderCard
          title="OpenAI (API)"
          status={getOpenAIStatus()}
          isExpanded={expandedProviders.openai}
          onToggle={() => toggleProvider('openai')}
        >
          {renderOpenAIContent()}
        </ProviderCard>
      )}

      {/* Empty state - no providers configured */}
      {!hasClaudeSession && !hasMiniMaxKey && !hasAnthropicKey && !hasOpenAIKey && (
        <div className="card">
          <div className="empty-state">
            <h3>No Providers Configured</h3>
            <p>Add your first provider in Settings to start monitoring usage</p>
          </div>
        </div>
      )}
    </div>
  );
}
