import { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';

interface Props {
  onUnlock: () => void;
}

export function UnlockScreen({ onUnlock }: Props) {
  const [password, setPassword] = useState('');
  const { unlock, loading, error } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password) {
      await unlock(password);
      onUnlock();
    }
  };

  return (
    <div style={{
      height: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--bg-primary)',
    }}>
      <div className="card" style={{ width: 360, textAlign: 'center' }}>
        <div style={{
          fontSize: 48,
          marginBottom: 20,
        }}>🔐</div>
        <h2 style={{ marginBottom: 8 }}>Unlock</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>
          Enter your master password to access API keys
        </p>

        {error && <div className="error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <input
              type="password"
              className="input"
              placeholder="Master password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={loading || !password}
          >
            {loading ? 'Unlocking...' : 'Unlock'}
          </button>
        </form>
      </div>
    </div>
  );
}
