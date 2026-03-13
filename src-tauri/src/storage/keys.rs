use std::path::PathBuf;
use tokio::fs;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

use crate::error::{AppError, AppResult};
use crate::models::api_key::{ApiKeyEntry, ApiKeyStore};

const KEY_STORE_FILENAME: &str = "keys.enc.json";

pub struct KeyStorage {
    base_path: PathBuf,
}

impl KeyStorage {
    pub fn new(base_path: PathBuf) -> Self {
        Self { base_path }
    }

    fn file_path(&self) -> PathBuf {
        self.base_path.join(KEY_STORE_FILENAME)
    }

    pub async fn load(&self) -> AppResult<ApiKeyStore> {
        let path = self.file_path();

        if !path.exists() {
            return Ok(ApiKeyStore::default());
        }

        let mut file = fs::File::open(&path)
            .await
            .map_err(|e| AppError::Storage(format!("Failed to open key store: {}", e)))?;

        let mut contents = String::new();
        file.read_to_string(&mut contents)
            .await
            .map_err(|e| AppError::Storage(format!("Failed to read key store: {}", e)))?;

        serde_json::from_str(&contents)
            .map_err(|e| AppError::Storage(format!("Failed to parse key store: {}", e)))
    }

    pub async fn save(&self, store: &ApiKeyStore) -> AppResult<()> {
        let path = self.file_path();

        // Ensure parent directory exists
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)
                .await
                .map_err(|e| AppError::Storage(format!("Failed to create directory: {}", e)))?;
        }

        let json = serde_json::to_string_pretty(store)
            .map_err(|e| AppError::Storage(format!("Failed to serialize key store: {}", e)))?;

        let mut file = fs::File::create(&path)
            .await
            .map_err(|e| AppError::Storage(format!("Failed to create key store: {}", e)))?;

        file.write_all(json.as_bytes())
            .await
            .map_err(|e| AppError::Storage(format!("Failed to write key store: {}", e)))?;

        Ok(())
    }

    pub async fn add_key(&self, entry: ApiKeyEntry) -> AppResult<()> {
        let mut store = self.load().await?;
        store.keys.push(entry);
        self.save(&store).await
    }

    pub async fn delete_key(&self, id: uuid::Uuid) -> AppResult<()> {
        let mut store = self.load().await?;
        store.keys.retain(|k| k.id != id);
        self.save(&store).await
    }

    pub async fn get_key(&self, id: uuid::Uuid) -> AppResult<Option<ApiKeyEntry>> {
        let store = self.load().await?;
        Ok(store.keys.into_iter().find(|k| k.id == id))
    }
}
