import type { ApiKeySummary } from '../../types';

interface Props {
  keys: ApiKeySummary[];
  onDelete: (id: string) => Promise<void>;
}

const providerLabels: Record<string, string> = {
  anthropic: '🧠 Anthropic',
  openai: '💬 OpenAI',
  minimax: '🈶 MiniMax',
  google: '🔵 Google',
};

export function ApiKeyList({ keys, onDelete }: Props) {
  if (keys.length === 0) {
    return (
      <div className="empty-state">
        <h3>No API Keys</h3>
        <p>Add your first API key to get started</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {keys.map((key) => (
        <div key={key.id} className="card" style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 20px',
        }}>
          <div>
            <div style={{ fontWeight: 500, marginBottom: 4 }}>
              {key.label || 'Unnamed'}
            </div>
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              {providerLabels[key.provider]} • {key.masked_key}
            </div>
          </div>
          <button
            className="btn btn-danger"
            onClick={() => onDelete(key.id)}
            style={{ padding: '8px 16px' }}
          >
            Delete
          </button>
        </div>
      ))}
    </div>
  );
}
