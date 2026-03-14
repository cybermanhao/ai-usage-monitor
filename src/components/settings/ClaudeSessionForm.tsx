import { useState } from 'react';
import { useClaudePlan } from '../../hooks/useClaudePlan';

export function ClaudeSessionForm() {
  const { session, loading, error, login, logout, refreshUsage, inputSessionKey } = useClaudePlan();
  const [sessionKeyInput, setSessionKeyInput] = useState('');

  const handleImport = async () => {
    if (sessionKeyInput.trim()) {
      await inputSessionKey(sessionKeyInput.trim());
      setSessionKeyInput('');
    }
  };

  // Not logged in - show sessionKey input form
  if (!session) {
    return (
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h3 style={{ margin: 0, marginBottom: 6 }}>Claude Account</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: 0 }}>
              Import your sessionKey to monitor Claude Pro usage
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

        {/* Instructions */}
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

        {/* Input and Import button */}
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

  // Logged in - show account info
  return (
    <div className="card">
      {/* Header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
      }}>
        <div>
          <h3 style={{ margin: 0, marginBottom: 4 }}>Claude Account</h3>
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

      {loading && (
        <div style={{ color: 'var(--text-muted)', padding: '20px 0', textAlign: 'center' }}>
          Fetching usage data...
        </div>
      )}

      {!loading && (
        <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
          Connected to Claude Pro. Usage data is available on the Dashboard.
        </div>
      )}
    </div>
  );
}
