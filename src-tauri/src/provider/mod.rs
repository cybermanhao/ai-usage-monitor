pub mod anthropic;
pub mod minimax;

pub use anthropic::AnthropicProvider;
pub use minimax::{MiniMaxProvider, CodingPlanRemain};

use async_trait::async_trait;
use chrono::NaiveDate;

use crate::error::AppResult;
use crate::models::api_key::Provider;
use crate::models::usage::{CostRecord, UsageRecord};

#[async_trait]
pub trait UsageProvider: Send + Sync {
    async fn fetch_usage(
        &self,
        api_key: &str,
        start: NaiveDate,
        end: NaiveDate,
    ) -> AppResult<Vec<UsageRecord>>;

    async fn fetch_costs(
        &self,
        api_key: &str,
        start: NaiveDate,
        end: NaiveDate,
    ) -> AppResult<Vec<CostRecord>>;

    async fn validate_key(&self, api_key: &str) -> AppResult<bool>;

    fn provider_name(&self) -> Provider;
}
