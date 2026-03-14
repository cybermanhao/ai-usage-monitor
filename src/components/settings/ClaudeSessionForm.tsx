import { useState, useEffect } from 'react';
import { useClaudePlan } from '../../hooks/useClaudePlan';
import { loadSessionsFromFile, switchSession, importSessionKey } from '../../services/tauri';

export function ClaudeSessionForm() {
  const { session, loading, error, refreshUsage, logout } = useClaudePlan();
  const [availableSessions, setAvailableSessions] = useState<string[]>([]);
  const [sessionKeyInput, setSessionKeyInput] = useState('');
  const [importing, setImporting] = useState(false);

  // Load available sessions from file
  useEffect(() => {
    loadSessionsFromFile()
      .then(setAvailableSessions)
      .catch(() => setAvailableSessions([]));
  }, [session]);

  const handleImport = async () => {
    if (!sessionKeyInput.trim()) return;
    setImporting(true);
    try {
      await importSessionKey(sessionKeyInput.trim());
      setSessionKeyInput('');
      // Reload sessions
      const sessions = await loadSessionsFromFile();
      setAvailableSessions(sessions);
    } catch (e) {
      console.error('Import failed:', e);
    } finally {
      setImporting(false);
    }
  };

  const handleSwitchAccount = async (name: string) => {
    try {
      await switchSession(name);
    } catch (e) {
      console.error('Switch failed:', e);
    }
  };

  // Not logged in - show options
  if (!session) {
    return (
      <div className="card">
        <div style={{ marginBottom: 16 }}>
          <h3 style={{ margin: 0, marginBottom: 6 }}>Claude Account</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: 0 }}>
            Import your sessionKey to monitor Claude Pro usage
          </p>
        </div>

        {/* Show available sessions if any */}
        {availableSessions.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
              Available accounts (click to switch):
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {availableSessions.map(name => (
                <button
                  key={name}
                  className="btn btn-secondary"
                  style={{ fontSize: 12 }}
                  onClick={() => handleSwitchAccount(name)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Manual import */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
            Or import a new sessionKey:
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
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
              className="btn btn-primary"
              onClick={handleImport}
              disabled={importing || !sessionKeyInput.trim()}
            >
              {importing ? '...' : 'Add'}
            </button>
          </div>
        </div>

        {/* Instructions */}
        <div style={{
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
            <li>Open Chrome with a profile logged into Claude.ai</li>
            <li>Press F12 → Application → Cookies → claude.ai</li>
            <li>Copy the <code>sessionKey</code> value</li>
            <li>Paste above and click Add</li>
          </ol>
        </div>

        {/* Multi-account tip */}
        <div style={{
          marginTop: 16,
          padding: '12px 16px',
          background: 'rgba(0, 168, 107, 0.1)',
          border: '1px solid rgba(0, 168, 107, 0.3)',
          borderRadius: 8,
          fontSize: 13,
        }}>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>
            Multi-account tip:
          </div>
          <div style={{ color: 'var(--text-secondary)' }}>
            Use different Chrome profiles for different Claude.ai accounts.
            Add each account's sessionKey above, then switch between them instantly!
          </div>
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

      {/* Quick switch to other accounts */}
      {availableSessions.length > 1 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
            Switch to another account:
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {availableSessions.map(name => (
              <button
                key={name}
                className="btn btn-secondary"
                style={{ fontSize: 12 }}
                onClick={() => handleSwitchAccount(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      )}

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
