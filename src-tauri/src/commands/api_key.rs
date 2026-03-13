use chrono::Utc;
use tauri::State;
use uuid::Uuid;

use crate::crypto;
use crate::models::api_key::{ApiKeyEntry, ApiKeySummary, Provider};
use crate::AppState;

#[tauri::command]
pub async fn add_api_key(
    state: State<'_, AppState>,
    provider: String,
    label: String,
    key: String,
) -> Result<String, String> {
    let provider = Provider::from_str(&provider).ok_or("Invalid provider")?;

    // Generate salt if not exists
    let mut store = state.key_storage.load().await.map_err(|e| e.to_string())?;
    if store.salt.is_empty() {
        store.salt = crypto::generate_salt();
    }

    // Derive key from master password (drop lock before async operations)
    let salt = store.salt.clone();
    let crypto_key = {
        let password = state.master_password.lock().map_err(|e| e.to_string())?;
        crypto::derive_key_from_password(&password, &salt)
            .map_err(|e| e.to_string())?
    };

    // Encrypt the API key
    let (encrypted_key, nonce) = crypto::encrypt(&key, &crypto_key).map_err(|e| e.to_string())?;

    let entry = ApiKeyEntry {
        id: Uuid::new_v4(),
        provider,
        label,
        encrypted_key,
        nonce,
        created_at: Utc::now(),
    };

    let entry_id = entry.id.to_string();
    state.key_storage.add_key(entry).await.map_err(|e| e.to_string())?;

    Ok(entry_id)
}

#[tauri::command]
pub async fn list_api_keys(state: State<'_, AppState>) -> Result<Vec<ApiKeySummary>, String> {
    let store = state.key_storage.load().await.map_err(|e| e.to_string())?;
    Ok(store.keys.iter().map(ApiKeySummary::from).collect())
}

#[tauri::command]
pub async fn delete_api_key(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let uuid = Uuid::parse_str(&id).map_err(|e| e.to_string())?;
    state.key_storage.delete_key(uuid).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_api_key(state: State<'_, AppState>, id: String) -> Result<String, String> {
    let uuid = Uuid::parse_str(&id).map_err(|e| e.to_string())?;
    let entry = state
        .key_storage
        .get_key(uuid)
        .await
        .map_err(|e| e.to_string())?
        .ok_or("Key not found")?;

    // Derive key from master password
    let store = state.key_storage.load().await.map_err(|e| e.to_string())?;
    let salt = store.salt.clone();
    let crypto_key = {
        let password = state.master_password.lock().map_err(|e| e.to_string())?;
        crypto::derive_key_from_password(&password, &salt)
            .map_err(|e| e.to_string())?
    };

    // Decrypt the API key
    crypto::decrypt(&entry.encrypted_key, &entry.nonce, &crypto_key).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn unlock_with_password(
    state: State<'_, AppState>,
    password: String,
) -> Result<bool, String> {
    // Try to load the store and verify password works
    let store = state.key_storage.load().await.map_err(|e| e.to_string())?;

    if store.keys.is_empty() {
        // First time - create with this password
        return Ok(true);
    }

    // Try to derive key and verify it works by attempting to decrypt first key
    if store.salt.is_empty() {
        return Err("Store not initialized".to_string());
    }

    let crypto_key = crypto::derive_key_from_password(&password, &store.salt)
        .map_err(|e| e.to_string())?;

    // Try to decrypt the first key to verify password
    if let Some(first_key) = store.keys.first() {
        let _ = crypto::decrypt(&first_key.encrypted_key, &first_key.nonce, &crypto_key)
            .map_err(|e| e.to_string())?;
    }

    Ok(true)
}

#[tauri::command]
pub fn set_master_password(state: State<'_, AppState>, password: String) -> Result<(), String> {
    // This is stored in memory for the session
    // In production, you'd want more secure handling
    let mut master = state.master_password.lock().map_err(|e| e.to_string())?;
    *master = password;
    Ok(())
}

#[tauri::command]
pub async fn is_initialized(state: State<'_, AppState>) -> Result<bool, String> {
    let store = state.key_storage.load().await.map_err(|e| e.to_string())?;
    // Initialized if we have a non-empty salt
    Ok(!store.salt.is_empty())
}

#[tauri::command]
pub async fn initialize_app(
    state: State<'_, AppState>,
    password: String,
) -> Result<(), String> {
    // Generate salt and save it
    let salt = crypto::generate_salt();

    // Verify password works by doing a test encryption
    let test_key = crypto::derive_key_from_password(&password, &salt)
        .map_err(|e| e.to_string())?;
    let (_, _) = crypto::encrypt("test", &test_key).map_err(|e| e.to_string())?;

    // Save the salt
    let store = state.key_storage.load().await.map_err(|e| e.to_string())?;
    let new_store = crate::models::api_key::ApiKeyStore {
        keys: store.keys,
        salt,
    };
    state.key_storage.save(&new_store).await.map_err(|e| e.to_string())?;

    // Set the password in memory
    let mut master = state.master_password.lock().map_err(|e| e.to_string())?;
    *master = password;

    Ok(())
}
