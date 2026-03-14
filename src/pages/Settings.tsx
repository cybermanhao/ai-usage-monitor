import { useApiKeys } from '../hooks/useApiKeys';
import { ApiKeyForm } from '../components/settings/ApiKeyForm';
import { ApiKeyList } from '../components/settings/ApiKeyList';
import { ClaudeSessionForm } from '../components/settings/ClaudeSessionForm';

export function Settings() {
  const { keys, addKey, deleteKey } = useApiKeys();

  const handleAddKey = async (data: { provider: string; label: string; key: string }) => {
    await addKey(data.provider as any, data.label, data.key);
  };

  return (
    <div>
      <h1 className="page-title">Settings</h1>
      <p className="page-subtitle">Manage your API keys and application settings</p>

      <div className="grid-2">
        <div>
          <h2 style={{ marginBottom: 16, fontSize: 18 }}>Claude Account</h2>
          <ClaudeSessionForm />
        </div>

        <div>
          <h2 style={{ marginBottom: 16, fontSize: 18 }}>API Keys</h2>
          <ApiKeyList keys={keys} onDelete={deleteKey} />
        </div>
      </div>

      <div style={{ marginTop: 24 }}>
        <h2 style={{ marginBottom: 16, fontSize: 18 }}>Add New API Key</h2>
        <ApiKeyForm onSubmit={handleAddKey} />
      </div>
    </div>
  );
}
