import { useState } from 'react';
import type { Provider, ApiKeyFormData } from '../../types';

interface Props {
  onSubmit: (data: ApiKeyFormData) => Promise<void>;
  onCancel?: () => void;
}

const providerOptions: { value: Provider; label: string; icon: string }[] = [
  { value: 'anthropic', label: 'Anthropic (Claude)', icon: '🧠' },
  { value: 'openai', label: 'OpenAI', icon: '💬' },
  { value: 'minimax', label: 'MiniMax', icon: '🈶' },
  { value: 'google', label: 'Google (Gemini)', icon: '🔵' },
];

export function ApiKeyForm({ onSubmit, onCancel }: Props) {
  const [formData, setFormData] = useState<ApiKeyFormData>({
    provider: 'anthropic',
    label: '',
    key: '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSubmit(formData);
      setFormData({ provider: 'anthropic', label: '', key: '' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card">
      <h3 style={{ marginBottom: 20 }}>Add API Key</h3>

      <div className="form-group">
        <label className="form-label">Provider</label>
        <select
          className="select"
          value={formData.provider}
          onChange={(e) => setFormData({ ...formData, provider: e.target.value as Provider })}
        >
          {providerOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.icon} {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="form-group">
        <label className="form-label">Label (optional)</label>
        <input
          type="text"
          className="input"
          placeholder="My Claude Key"
          value={formData.label}
          onChange={(e) => setFormData({ ...formData, label: e.target.value })}
        />
      </div>

      <div className="form-group">
        <label className="form-label">API Key</label>
        <input
          type="password"
          className="input"
          placeholder="sk-ant-..."
          value={formData.key}
          onChange={(e) => setFormData({ ...formData, key: e.target.value })}
          required
        />
      </div>

      <div style={{ display: 'flex', gap: 12 }}>
        <button type="submit" className="btn btn-primary" disabled={loading || !formData.key}>
          {loading ? 'Adding...' : 'Add Key'}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
