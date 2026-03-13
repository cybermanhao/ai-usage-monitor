use chrono::NaiveDate;
use serde::{Deserialize, Serialize};

use super::api_key::Provider;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UsageRecord {
    pub provider: Provider,
    pub date: NaiveDate,
    pub tokens_input: u64,
    pub tokens_output: u64,
    pub tokens_cache_creation: u64,
    pub tokens_cache_read: u64,
    pub model: String,
}

impl UsageRecord {
    pub fn total_tokens(&self) -> u64 {
        self.tokens_input
            + self.tokens_output
            + self.tokens_cache_creation
            + self.tokens_cache_read
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CostRecord {
    pub provider: Provider,
    pub date: NaiveDate,
    pub cost_usd: f64,
    pub model: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProviderUsage {
    pub provider: Provider,
    pub usage: Vec<UsageRecord>,
    pub costs: Vec<CostRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailySummary {
    pub date: NaiveDate,
    pub total_tokens: u64,
    pub total_cost_usd: f64,
    pub provider_breakdown: Vec<ProviderSummary>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProviderSummary {
    pub provider: Provider,
    pub tokens: u64,
    pub cost_usd: f64,
}
