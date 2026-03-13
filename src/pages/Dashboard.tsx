import { useApiKeys } from '../hooks/useApiKeys';
import { useUsageData, useCodingPlanRemain } from '../hooks/useUsageData';
import { ClaudePlanCard } from '../components/ClaudePlanCard';

function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
  return n.toString();
}


export function Dashboard() {
  const { keys } = useApiKeys();
  const { data, loading, error, refresh } = useUsageData();
  const { data: codingPlan, loading: cpLoading, error: cpError, refresh: cpRefresh } = useCodingPlanRemain();

  // Get today's date string
  const today = new Date().toISOString().split('T')[0];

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

  const hasMiniMaxKey = keys.some(k => (k.provider as string) === 'MiniMax');
  const totalWeeklyTokens = providerStats.reduce((sum, p) => sum + p.totalTokens, 0);
  const totalTodayTokens = providerStats.reduce((sum, p) => sum + p.todayTokens, 0);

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

      {keys.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <h3>No API Keys Configured</h3>
            <p>Add your first API key in Settings to start monitoring usage</p>
          </div>
        </div>
      ) : (
        <>
          {/* Summary Cards */}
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
                Providers
              </div>
              <div style={{ fontSize: 32, fontWeight: 700, color: 'var(--accent-green)' }}>
                {keys.length}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                configured
              </div>
            </div>
          </div>

          {/* Provider Details */}
          {providerStats.map(stats => (
            <div key={stats.key.id} className="card" style={{ marginTop: 20 }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16
              }}>
                <h3 style={{ margin: 0 }}>
                  {stats.key.provider}
                  <span style={{
                    fontSize: 12,
                    marginLeft: 8,
                    color: stats.hasData ? 'var(--accent-green)' : 'var(--text-muted)',
                    fontWeight: 400
                  }}>
                    {stats.hasData ? 'Active' : 'No data'}
                  </span>
                </h3>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 20, fontWeight: 600 }}>
                    {loading ? '...' : formatNumber(stats.totalTokens)}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {stats.todayTokens > 0
                      ? `${formatNumber(stats.todayTokens)} today`
                      : 'No usage today'}
                  </div>
                </div>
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
          ))}

          {/* Claude Pro Subscription */}
          <ClaudePlanCard />

          {/* MiniMax Coding Plan */}
          {hasMiniMaxKey && (
            <div className="card" style={{ marginTop: 20 }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16
              }}>
                <h3 style={{ margin: 0 }}>MiniMax Coding Plan</h3>
                <button
                  className="btn btn-secondary"
                  style={{ padding: '4px 12px', fontSize: 12 }}
                  onClick={cpRefresh}
                  disabled={cpLoading}
                >
                  {cpLoading ? '...' : 'Refresh'}
                </button>
              </div>

              {cpError && <div className="error" style={{ marginBottom: 10 }}>Error: {cpError}</div>}

              {cpLoading ? (
                <p style={{ color: 'var(--text-muted)' }}>Loading...</p>
              ) : codingPlan ? (
                <div className="grid-3">
                  <div>
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>Remaining</div>
                    <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--accent-green)' }}>
                      ${codingPlan.remain_balance.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>Used</div>
                    <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--accent-pink)' }}>
                      ${codingPlan.used_balance.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>Credits</div>
                    <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--accent-cyan)' }}>
                      {codingPlan.remain_credit.toFixed(0)}
                    </div>
                  </div>
                </div>
              ) : (
                <p style={{ color: 'var(--text-muted)' }}>
                  Unable to fetch coding plan data (API may be blocked)
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
