import { ReactNode } from 'react';

interface ProviderCardProps {
  title: string;
  status?: 'connected' | 'disconnected';
  isExpanded: boolean;
  onToggle: () => void;
  children: ReactNode;
}

export function ProviderCard({ title, status, isExpanded, onToggle, children }: ProviderCardProps) {
  const contentId = `provider-content-${title.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        aria-controls={contentId}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          cursor: 'pointer',
          padding: '12px 0',
          width: '100%',
          background: 'none',
          border: 'none',
          textAlign: 'left',
          fontFamily: 'inherit',
        }}
        onFocus={(e) => {
          e.currentTarget.style.outline = '2px solid var(--accent-blue)';
          e.currentTarget.style.outlineOffset = '2px';
        }}
        onBlur={(e) => {
          e.currentTarget.style.outline = 'none';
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
      </button>
      {isExpanded && <div id={contentId} style={{ paddingBottom: 12 }}>{children}</div>}
    </div>
  );
}
