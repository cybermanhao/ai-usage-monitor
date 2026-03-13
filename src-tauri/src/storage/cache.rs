use std::path::PathBuf;
use tokio::fs;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

use crate::error::{AppError, AppResult};
use crate::models::api_key::Provider;
use crate::models::usage::{CostRecord, UsageRecord};

const CACHE_DIR: &str = "cache";

pub struct CacheStorage {
    base_path: PathBuf,
}

impl CacheStorage {
    pub fn new(base_path: PathBuf) -> Self {
        Self {
            base_path: base_path.join(CACHE_DIR),
        }
    }

    async fn ensure_dir(&self) -> AppResult<()> {
        fs::create_dir_all(&self.base_path)
            .await
            .map_err(|e| AppError::Storage(format!("Failed to create cache dir: {}", e)))?;
        Ok(())
    }

    fn provider_file(&self, provider: &Provider) -> PathBuf {
        self.base_path.join(format!("{}.json", provider.as_str()))
    }

    pub async fn read_usage(&self, provider: &Provider) -> AppResult<Vec<UsageRecord>> {
        let path = self.provider_file(provider);

        if !path.exists() {
            return Ok(Vec::new());
        }

        self.ensure_dir().await?;

        let mut file = fs::File::open(&path)
            .await
            .map_err(|e| AppError::Storage(format!("Failed to open cache: {}", e)))?;

        let mut contents = String::new();
        file.read_to_string(&mut contents)
            .await
            .map_err(|e| AppError::Storage(format!("Failed to read cache: {}", e)))?;

        serde_json::from_str(&contents)
            .map_err(|e| AppError::Storage(format!("Failed to parse cache: {}", e)))
    }

    pub async fn write_usage(&self, provider: &Provider, records: &[UsageRecord]) -> AppResult<()> {
        self.ensure_dir().await?;

        let path = self.provider_file(provider);
        let json = serde_json::to_string_pretty(records)
            .map_err(|e| AppError::Storage(format!("Failed to serialize cache: {}", e)))?;

        let mut file = fs::File::create(&path)
            .await
            .map_err(|e| AppError::Storage(format!("Failed to create cache: {}", e)))?;

        file.write_all(json.as_bytes())
            .await
            .map_err(|e| AppError::Storage(format!("Failed to write cache: {}", e)))?;

        Ok(())
    }

    pub async fn read_costs(&self, provider: &Provider) -> AppResult<Vec<CostRecord>> {
        let path = self
            .base_path
            .join(format!("{}_costs.json", provider.as_str()));

        if !path.exists() {
            return Ok(Vec::new());
        }

        let mut file = fs::File::open(&path)
            .await
            .map_err(|e| AppError::Storage(format!("Failed to open cost cache: {}", e)))?;

        let mut contents = String::new();
        file.read_to_string(&mut contents)
            .await
            .map_err(|e| AppError::Storage(format!("Failed to read cost cache: {}", e)))?;

        serde_json::from_str(&contents)
            .map_err(|e| AppError::Storage(format!("Failed to parse cost cache: {}", e)))
    }

    pub async fn write_costs(&self, provider: &Provider, records: &[CostRecord]) -> AppResult<()> {
        self.ensure_dir().await?;

        let path = self
            .base_path
            .join(format!("{}_costs.json", provider.as_str()));
        let json = serde_json::to_string_pretty(records)
            .map_err(|e| AppError::Storage(format!("Failed to serialize cost cache: {}", e)))?;

        let mut file = fs::File::create(&path)
            .await
            .map_err(|e| AppError::Storage(format!("Failed to create cost cache: {}", e)))?;

        file.write_all(json.as_bytes())
            .await
            .map_err(|e| AppError::Storage(format!("Failed to write cost cache: {}", e)))?;

        Ok(())
    }
}
