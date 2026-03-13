import { useState, useEffect } from 'react';
import type { CodingPlanRemain } from '../../types';
import { fetchCodingPlanRemain } from '../../services/tauri';

interface MiniMaxCardProps {
  onNavigateToSettings?: () => void;
}

export function MiniMaxCard({ onNavigateToSettings }: MiniMaxCardProps) {
  const [data, setData] = useState<CodingPlanRemain | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasKey, setHasKey] = useState<boolean | null>(null);

  useEffect(() => {
    checkKeyAndLoad();
  }, []);

  async function checkKeyAndLoad() {
    setLoading(true);
    setError(null);

    try {
      // Try to fetch coding plan data - this will fail if no API key
      const result = await fetchCodingPlanRemain();
      setData(result);
      setHasKey(true);
    } catch (e) {
      const errMsg = String(e).toLowerCase();
      // If error related to missing API key or authorization, show not configured
      if (errMsg.includes('api key') || errMsg.includes('not configured') || errMsg.includes('unauthorized') || errMsg.includes('401')) {
        setHasKey(false);
      } else {
        // Some other error - might have a key but API failed
        setHasKey(true);
        setError(String(e));
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleRefresh() {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchCodingPlanRemain();
      setData(result);
      setHasKey(true);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  // Not configured state
  if (hasKey === false && !loading) {
    return (
      <div className="card">
        <h3 style={{ margin: '0 0 16px 0' }}>MiniMax Coding Plan</h3>
        <div style={{ padding: '20px 0', textAlign: 'center' }}>
          <p style={{ color: 'var(--text-muted)', marginBottom: 12 }}>
            MiniMax API key not configured
          </p>
          <button className="btn btn-primary" onClick={onNavigateToSettings}>
            Configure in Settings
          </button>
        </div>
      </div>
    );
  }

  // Loading state
  if (loading && !data) {
    return (
      <div className="card">
        <h3 style={{ margin: '0 0 16px 0' }}>MiniMax Coding Plan</h3>
        <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading...
        </div>
      </div>
    );
  }

  // Error state
  if (error && !data) {
    return (
      <div className="card">
        <h3 style={{ margin: '0 0 16px 0' }}>MiniMax Coding Plan</h3>
        <div style={{ padding: '20px 0' }}>
          <div className="error" style={{ marginBottom: 12 }}>{error}</div>
          <button className="btn btn-secondary" onClick={handleRefresh}>Retry</button>
        </div>
      </div>
    );
  }

  // Logged in - show usage
  return (
    <div className="card">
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
          onClick={handleRefresh}
          disabled={loading}
        >
          {loading ? '...' : 'Refresh'}
        </button>
      </div>

      {error && <div className="error" style={{ marginBottom: 10 }}>{error}</div>}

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

      {!data && !error && (
        <p style={{ color: 'var(--text-muted)' }}>
          Unable to fetch coding plan data (API may be blocked)
        </p>
      )}
    </div>
  );
}