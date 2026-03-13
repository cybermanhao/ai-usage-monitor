use std::collections::HashMap;
use std::sync::Arc;

use chrono::NaiveDate;
use tauri::State;

use crate::crypto;
use crate::error::AppError;
use crate::models::api_key::{Provider, ApiKeyEntry};
use crate::models::usage::UsageRecord;
use crate::provider::{AnthropicProvider, MiniMaxProvider, UsageProvider};
use crate::AppState;

fn get_provider(p: &Provider) -> Arc<dyn UsageProvider> {
    match p {
        Provider::Anthropic => Arc::new(AnthropicProvider::new()) as Arc<dyn UsageProvider>,
        Provider::MiniMax => Arc::new(MiniMaxProvider::new()) as Arc<dyn UsageProvider>,
        _ => panic!("Unsupported provider"),
    }
}

async fn decrypt_api_key(state: &State<'_, AppState>, entry: &ApiKeyEntry) -> Result<String, String> {
    let store = state.key_storage.load().await.map_err(|e| e.to_string())?;
    let salt = store.salt.clone();
    let crypto_key = {
        let password = state.master_password.lock().map_err(|e| e.to_string())?;
        crypto::derive_key_from_password(&password, &salt)
            .map_err(|e| e.to_string())?
    };
    crypto::decrypt(&entry.encrypted_key, &entry.nonce, &crypto_key)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn fetch_usage(
    state: State<'_, AppState>,
    provider: String,
    start_date: String,
    end_date: String,
) -> Result<Vec<UsageRecord>, String> {
    let p = Provider::from_str(&provider).ok_or("Invalid provider")?;

    // Find the API key for this provider
    let store = state.key_storage.load().await.map_err(|e| e.to_string())?;
    let key_entry = store
        .keys
        .iter()
        .find(|k| k.provider == p)
        .ok_or("No API key found for this provider")?;

    // Decrypt the API key
    let api_key = decrypt_api_key(&state, key_entry).await?;

    // Get provider and fetch usage
    let provider_impl = get_provider(&p);
    let start = NaiveDate::parse_from_str(&start_date, "%Y-%m-%d")
        .map_err(|e| format!("Invalid start date: {}", e))?;
    let end = NaiveDate::parse_from_str(&end_date, "%Y-%m-%d")
        .map_err(|e| format!("Invalid end date: {}", e))?;

    let usage = provider_impl
        .fetch_usage(&api_key, start, end)
        .await
        .map_err(|e| e.to_string())?;

    // Cache the results
    state.cache_storage.write_usage(&p, &usage).await.map_err(|e| e.to_string())?;

    Ok(usage)
}

#[tauri::command]
pub async fn fetch_all_usage(
    state: State<'_, AppState>,
    start_date: String,
    end_date: String,
) -> Result<HashMap<String, Vec<UsageRecord>>, String> {
    let start = NaiveDate::parse_from_str(&start_date, "%Y-%m-%d")
        .map_err(|e| format!("Invalid start date: {}", e))?;
    let end = NaiveDate::parse_from_str(&end_date, "%Y-%m-%d")
        .map_err(|e| format!("Invalid end date: {}", e))?;

    let store = state.key_storage.load().await.map_err(|e| e.to_string())?;

    let mut results = HashMap::new();

    for key_entry in &store.keys {
        let p = &key_entry.provider;

        // Skip unsupported providers
        if !matches!(p, Provider::Anthropic | Provider::MiniMax) {
            continue;
        }

        // Decrypt the API key
        let api_key = match decrypt_api_key(&state, key_entry).await {
            Ok(k) => k,
            Err(e) => {
                // Skip this provider if we can't decrypt the key
                tracing::warn!("Failed to decrypt key for {:?}: {}", p, e);
                continue;
            }
        };

        let provider_impl = get_provider(p);

        match provider_impl.fetch_usage(&api_key, start, end).await {
            Ok(usage) => {
                // Cache the results
                let _ = state.cache_storage.write_usage(p, &usage).await;
                results.insert(p.as_str().to_string(), usage);
            }
            Err(e) => {
                tracing::warn!("Failed to fetch usage for {:?}: {}", p, e);
            }
        }
    }

    Ok(results)
}

#[tauri::command]
pub async fn get_cached_usage(
    state: State<'_, AppState>,
    provider: String,
) -> Result<Vec<UsageRecord>, String> {
    let p = Provider::from_str(&provider).ok_or("Invalid provider")?;
    state.cache_storage.read_usage(&p).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn test_api_key(
    state: State<'_, AppState>,
    provider: String,
    api_key: String,
) -> Result<bool, String> {
    let p = Provider::from_str(&provider).ok_or("Invalid provider")?;
    let provider_impl = get_provider(&p);
    provider_impl.validate_key(&api_key).await.map_err(|e| e.to_string())
}

/// Coding Plan 剩余额度
#[derive(Debug, serde::Serialize)]
pub struct CodingPlanRemain {
    pub total_balance: f64,
    pub used_balance: f64,
    pub remain_balance: f64,
    pub total_credit: f64,
    pub used_credit: f64,
    pub remain_credit: f64,
}

#[tauri::command]
pub async fn fetch_coding_plan_remain(
    state: State<'_, AppState>,
) -> Result<CodingPlanRemain, String> {
    let store = state.key_storage.load().await.map_err(|e| e.to_string())?;

    // Find MiniMax API key
    let key_entry = store
        .keys
        .iter()
        .find(|k| k.provider == Provider::MiniMax)
        .ok_or("No MiniMax API key found")?;

    // Decrypt the API key
    let api_key = decrypt_api_key(&state, key_entry).await?;

    // Fetch coding plan remain
    let provider = MiniMaxProvider::new();
    let remain = provider.fetch_coding_plan_remain(&api_key).await.map_err(|e| e.to_string())?;

    Ok(CodingPlanRemain {
        total_balance: remain.total_balance.unwrap_or(0.0),
        used_balance: remain.used_balance.unwrap_or(0.0),
        remain_balance: remain.remain_balance.unwrap_or(0.0),
        total_credit: remain.total_credit.unwrap_or(0.0),
        used_credit: remain.used_credit.unwrap_or(0.0),
        remain_credit: remain.remain_credit.unwrap_or(0.0),
    })
}
