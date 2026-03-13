export type Provider = 'anthropic' | 'openai' | 'minimax' | 'google';

export interface ApiKeySummary {
  id: string;
  provider: Provider;
  label: string;
  masked_key: string;
  created_at: string;
}

export interface ApiKeyFormData {
  provider: Provider;
  label: string;
  key: string;
}
