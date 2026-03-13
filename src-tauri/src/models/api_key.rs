use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Provider {
    Anthropic,
    OpenAi,
    MiniMax,
    Google,
}

impl Provider {
    pub fn from_str(s: &str) -> Option<Self> {
        match s.to_lowercase().as_str() {
            "anthropic" => Some(Provider::Anthropic),
            "openai" | "open_ai" => Some(Provider::OpenAi),
            "minimax" => Some(Provider::MiniMax),
            "google" | "gemini" => Some(Provider::Google),
            _ => None,
        }
    }

    pub fn as_str(&self) -> &'static str {
        match self {
            Provider::Anthropic => "anthropic",
            Provider::OpenAi => "openai",
            Provider::MiniMax => "minimax",
            Provider::Google => "google",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApiKeyEntry {
    pub id: Uuid,
    pub provider: Provider,
    pub label: String,
    pub encrypted_key: String,
    pub nonce: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApiKeySummary {
    pub id: Uuid,
    pub provider: Provider,
    pub label: String,
    pub masked_key: String,
    pub created_at: DateTime<Utc>,
}

impl From<&ApiKeyEntry> for ApiKeySummary {
    fn from(entry: &ApiKeyEntry) -> Self {
        let masked = if entry.encrypted_key.len() > 8 {
            format!(
                "{}...{}",
                &entry.encrypted_key[..4],
                &entry.encrypted_key[entry.encrypted_key.len() - 4..]
            )
        } else {
            "****".to_string()
        };

        ApiKeySummary {
            id: entry.id,
            provider: entry.provider.clone(),
            label: entry.label.clone(),
            masked_key: masked,
            created_at: entry.created_at,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApiKeyStore {
    pub keys: Vec<ApiKeyEntry>,
    pub salt: String,
}

impl Default for ApiKeyStore {
    fn default() -> Self {
        Self {
            keys: Vec::new(),
            salt: String::new(),
        }
    }
}
