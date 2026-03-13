use std::path::PathBuf;
use tokio::fs;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

use crate::error::{AppError, AppResult};
use crate::models::config::AppConfig;

const CONFIG_FILENAME: &str = "config.json";

pub struct ConfigStorage {
    base_path: PathBuf,
}

impl ConfigStorage {
    pub fn new(base_path: PathBuf) -> Self {
        Self { base_path }
    }

    fn file_path(&self) -> PathBuf {
        self.base_path.join(CONFIG_FILENAME)
    }

    pub async fn load(&self) -> AppResult<AppConfig> {
        let path = self.file_path();

        if !path.exists() {
            return Ok(AppConfig::default());
        }

        let mut file = fs::File::open(&path)
            .await
            .map_err(|e| AppError::Storage(format!("Failed to open config: {}", e)))?;

        let mut contents = String::new();
        file.read_to_string(&mut contents)
            .await
            .map_err(|e| AppError::Storage(format!("Failed to read config: {}", e)))?;

        serde_json::from_str(&contents)
            .map_err(|e| AppError::Storage(format!("Failed to parse config: {}", e)))
    }

    pub async fn save(&self, config: &AppConfig) -> AppResult<()> {
        let path = self.file_path();

        // Ensure parent directory exists
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)
                .await
                .map_err(|e| AppError::Storage(format!("Failed to create directory: {}", e)))?;
        }

        let json = serde_json::to_string_pretty(config)
            .map_err(|e| AppError::Storage(format!("Failed to serialize config: {}", e)))?;

        let mut file = fs::File::create(&path)
            .await
            .map_err(|e| AppError::Storage(format!("Failed to create config: {}", e)))?;

        file.write_all(json.as_bytes())
            .await
            .map_err(|e| AppError::Storage(format!("Failed to write config: {}", e)))?;

        Ok(())
    }
}
