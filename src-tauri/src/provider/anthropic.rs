use async_trait::async_trait;
use chrono::NaiveDate;
use reqwest::Client;
use serde::Deserialize;

use crate::error::{AppError, AppResult};
use crate::models::api_key::Provider;
use crate::models::usage::{CostRecord, UsageRecord};
use super::UsageProvider;

pub struct AnthropicProvider {
    client: Client,
}

impl AnthropicProvider {
    pub fn new() -> Self {
        Self {
            client: Client::new(),
        }
    }
}

impl Default for AnthropicProvider {
    fn default() -> Self {
        Self::new()
    }
}

/// Anthropic Usage API Response
/// {
///   "data": [
///     {
///       "starting_at": "2026-03-06T00:00:00Z",
///       "ending_at": "2026-03-07T00:00:00Z",
///       "results": [
///         {
///           "model": "claude-3-5-sonnet-20241022",
///           "input_tokens": 1000,
///           "output_tokens": 500,
///           "cache_creation_tokens": 0,
///           "cache_read_tokens": 200
///         }
///       ]
///     }
///   ]
/// }
#[derive(Debug, Deserialize)]
struct UsageResponse {
    #[serde(rename = "data")]
    data: Vec<DayUsage>,
}

#[derive(Debug, Deserialize)]
struct DayUsage {
    #[serde(rename = "starting_at")]
    starting_at: String,
    #[serde(rename = "results")]
    results: Vec<ModelUsage>,
}

#[derive(Debug, Deserialize)]
struct ModelUsage {
    #[serde(rename = "model")]
    model: String,
    #[serde(rename = "input_tokens")]
    input_tokens: u64,
    #[serde(rename = "output_tokens")]
    output_tokens: u64,
    #[serde(rename = "cache_creation_tokens")]
    cache_creation_tokens: u64,
    #[serde(rename = "cache_read_tokens")]
    cache_read_tokens: Option<u64>,
}

/// Anthropic Cost API Response
/// {
///   "data": [
///     {
///       "starting_at": "2026-03-06T00:00:00Z",
///       "ending_at": "2026-03-07T00:00:00Z",
///       "results": [
///         {
///           "model": "claude-3-5-sonnet-20241022",
///           "cost": "0.50"
///         }
///       ]
///     }
///   ]
/// }
#[derive(Debug, Deserialize)]
struct CostResponse {
    #[serde(rename = "data")]
    data: Vec<DayCost>,
}

#[derive(Debug, Deserialize)]
struct DayCost {
    #[serde(rename = "starting_at")]
    starting_at: String,
    #[serde(rename = "results")]
    results: Vec<ModelCost>,
}

#[derive(Debug, Deserialize)]
struct ModelCost {
    #[serde(rename = "model")]
    model: String,
    #[serde(rename = "cost")]
    cost: String,
}

#[async_trait]
impl UsageProvider for AnthropicProvider {
    async fn fetch_usage(
        &self,
        api_key: &str,
        start: NaiveDate,
        end: NaiveDate,
    ) -> AppResult<Vec<UsageRecord>> {
        let url = format!(
            "https://api.anthropic.com/v1/organizations/usage_report/messages?\
starting_at={}T00:00:00Z&\
ending_at={}T23:59:59Z&\
bucket_width=1d",
            start, end
        );

        let response = self
            .client
            .get(&url)
            .header("anthropic-version", "2023-06-01")
            .header("x-api-key", api_key)
            .send()
            .await
            .map_err(|e| AppError::Network(e.to_string()))?;

        let status = response.status();
        let body = response.text().await.unwrap_or_default();

        if !status.is_success() {
            tracing::error!("Anthropic API error: {} - {}", status, body);
            return Err(AppError::Provider(format!(
                "Anthropic API error: {} - {}\n\n\
NOTE: Usage API requires Admin API Key (sk-ant-admin-...) and Organization account",
                status, body
            )));
        }

        tracing::debug!("Anthropic API response: {}", body);

        let data: UsageResponse = serde_json::from_str(&body)
            .map_err(|e| AppError::Provider(format!("Failed to parse response: {}\nResponse: {}", e, body)))?;

        let records: Vec<UsageRecord> = data
            .data
            .into_iter()
            .filter_map(|day| {
                // Parse date from "2026-03-06T00:00:00Z" -> "2026-03-06"
                let date_str = day.starting_at.split('T').next()?;
                let date = NaiveDate::parse_from_str(date_str, "%Y-%m-%d").ok()?;

                // Aggregate all model usage for this day
                for model_usage in day.results {
                    return Some(UsageRecord {
                        provider: Provider::Anthropic,
                        date,
                        tokens_input: model_usage.input_tokens,
                        tokens_output: model_usage.output_tokens,
                        tokens_cache_creation: model_usage.cache_creation_tokens,
                        tokens_cache_read: model_usage.cache_read_tokens.unwrap_or(0),
                        model: model_usage.model,
                    });
                }
                None
            })
            .collect();

        Ok(records)
    }

    async fn fetch_costs(
        &self,
        api_key: &str,
        start: NaiveDate,
        end: NaiveDate,
    ) -> AppResult<Vec<CostRecord>> {
        let url = format!(
            "https://api.anthropic.com/v1/organizations/cost_report?\
starting_at={}T00:00:00Z&\
ending_at={}T23:59:59Z&\
bucket_width=1d",
            start, end
        );

        let response = self
            .client
            .get(&url)
            .header("anthropic-version", "2023-06-01")
            .header("x-api-key", api_key)
            .send()
            .await
            .map_err(|e| AppError::Network(e.to_string()))?;

        if !response.status().is_success() {
            let status = response.status();
            let body = response.text().await.unwrap_or_default();
            return Err(AppError::Provider(format!(
                "Anthropic Cost API error: {} - {}",
                status, body
            )));
        }

        let data: CostResponse = response
            .json()
            .await
            .map_err(|e| AppError::Provider(format!("Failed to parse cost response: {}", e)))?;

        let records: Vec<CostRecord> = data
            .data
            .into_iter()
            .filter_map(|day| {
                let date_str = day.starting_at.split('T').next()?;
                let date = NaiveDate::parse_from_str(date_str, "%Y-%m-%d").ok()?;

                for model_cost in day.results {
                    let cost_usd: f64 = model_cost.cost.parse().unwrap_or(0.0);
                    return Some(CostRecord {
                        provider: Provider::Anthropic,
                        date,
                        cost_usd,
                        model: model_cost.model,
                    });
                }
                None
            })
            .collect();

        Ok(records)
    }

    async fn validate_key(&self, api_key: &str) -> AppResult<bool> {
        let url = "https://api.anthropic.com/v1/messages";

        let response = self
            .client
            .post(url)
            .header("anthropic-version", "2023-06-01")
            .header("x-api-key", api_key)
            .header("content-type", "application/json")
            .json(&serde_json::json!({
                "model": "claude-3-haiku-20240307",
                "max_tokens": 1,
                "messages": [{"role": "user", "content": "hi"}]
            }))
            .send()
            .await
            .map_err(|e| AppError::Network(e.to_string()))?;

        Ok(response.status().is_success())
    }

    fn provider_name(&self) -> Provider {
        Provider::Anthropic
    }
}
