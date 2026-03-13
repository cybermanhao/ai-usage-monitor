use tauri::State;

use crate::models::config::AppConfig;
use crate::AppState;

#[tauri::command]
pub async fn get_config(state: State<'_, AppState>) -> Result<AppConfig, String> {
    state.config_storage.load().await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn update_config(state: State<'_, AppState>, config: AppConfig) -> Result<(), String> {
    state.config_storage.save(&config).await.map_err(|e| e.to_string())
}
