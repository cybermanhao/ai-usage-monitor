use async_trait::async_trait;
use chrono::NaiveDate;
use reqwest::Client;
use serde::Deserialize;

use crate::error::{AppError, AppResult};
use crate::models::api_key::Provider;
use crate::models::usage::{CostRecord, UsageRecord};
use super::UsageProvider;

pub struct MiniMaxProvider {
    client: Client,
}

impl MiniMaxProvider {
    pub fn new() -> Self {
        Self {
            client: Client::new(),
        }
    }

    fn get_base_url(&self) -> &str {
        "https://api.minimax.chat"
    }
}

impl Default for MiniMaxProvider {
    fn default() -> Self {
        Self::new()
    }
}

/// Coding Plan 剩余额度
#[derive(Debug, Deserialize)]
struct CodingPlanResponse {
    #[serde(rename = "data")]
    data: Option<CodingPlanData>,
    #[serde(rename = "base_resp")]
    base_resp: BaseResp,
}

#[derive(Debug, Deserialize)]
struct CodingPlanData {
    #[serde(rename = "coding_plan_remain")]
    coding_plan_remain: Option<CodingPlanRemain>,
}

#[derive(Debug, Deserialize)]
pub struct CodingPlanRemain {
    #[serde(rename = "total_balance")]
    pub total_balance: Option<f64>,
    #[serde(rename = "used_balance")]
    pub used_balance: Option<f64>,
    #[serde(rename = "remain_balance")]
    pub remain_balance: Option<f64>,
    #[serde(rename = "total_credit")]
    pub total_credit: Option<f64>,
    #[serde(rename = "used_credit")]
    pub used_credit: Option<f64>,
    #[serde(rename = "remain_credit")]
    pub remain_credit: Option<f64>,
}

#[derive(Debug, Deserialize)]
struct BaseResp {
    #[serde(rename = "status_code")]
    status_code: i32,
    #[serde(rename = "status_msg")]
    status_msg: String,
}

impl MiniMaxProvider {
    /// 获取 Coding Plan 剩余额度
    pub async fn fetch_coding_plan_remain(&self, api_key: &str) -> AppResult<CodingPlanRemain> {
        let url = "https://www.minimax.io/v1/api/openplatform/coding_plan/remains";

        let response = self
            .client
            .get(url)
            .header("Authorization", format!("Bearer {}", api_key))
            .header("Content-Type", "application/json")
            .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
            .header("Accept", "application/json")
            .header("Accept-Language", "zh-CN,zh;q=0.9,en;q=0.8")
            .send()
            .await
            .map_err(|e| AppError::Network(e.to_string()))?;

        let status = response.status();
        let body = response.text().await.unwrap_or_default();

        if !status.is_success() {
            tracing::error!("MiniMax Coding Plan API error: {} - {}", status, body);
            return Err(AppError::Provider(format!(
                "Coding Plan API error: {} - {}",
                status, body
            )));
        }

        let data: CodingPlanResponse = serde_json::from_str(&body)
            .map_err(|e| AppError::Provider(format!("Failed to parse response: {}", e)))?;

        if data.base_resp.status_code != 0 {
            return Err(AppError::Provider(format!(
                "API error: {}",
                data.base_resp.status_msg
            )));
        }

        data.data
            .and_then(|d| d.coding_plan_remain)
            .ok_or_else(|| AppError::Provider("No coding plan data".to_string()))
    }
}

#[async_trait]
impl UsageProvider for MiniMaxProvider {
    async fn fetch_usage(
        &self,
        api_key: &str,
        _start: NaiveDate,
        _end: NaiveDate,
    ) -> AppResult<Vec<UsageRecord>> {
        // MiniMax 文档中暂未找到独立的 Usage API
        // 需要用户通过计费页面手动查看或使用其他方式
        // 这里先返回空列表，后续有 API 再补充

        let _ = api_key;

        // TODO: Implement when MiniMax provides Usage API
        // For now, return empty
        Ok(Vec::new())
    }

    async fn fetch_costs(
        &self,
        api_key: &str,
        _start: NaiveDate,
        _end: NaiveDate,
    ) -> AppResult<Vec<CostRecord>> {
        // MiniMax 暂未提供公开的 Cost API
        // 需要调研是否有企业级 API 或其他方式

        let _ = api_key;

        // TODO: Implement when available
        Ok(Vec::new())
    }

    async fn validate_key(&self, api_key: &str) -> AppResult<bool> {
        // Test with a minimal API call
        let url = format!("{}/v1/text/chatcompletion_v2", self.get_base_url());

        let response = self
            .client
            .post(&url)
            .header("Authorization", format!("Bearer {}", api_key))
            .header("Content-Type", "application/json")
            .json(&serde_json::json!({
                "model": "MiniMax-M2.1",
                "messages": [{"role": "user", "content": "hi"}]
            }))
            .send()
            .await
            .map_err(|e| AppError::Network(e.to_string()))?;

        // 401 or 403 means invalid key
        if response.status() == reqwest::StatusCode::UNAUTHORIZED
            || response.status() == reqwest::StatusCode::FORBIDDEN
        {
            return Ok(false);
        }

        Ok(response.status().is_success())
    }

    fn provider_name(&self) -> Provider {
        Provider::MiniMax
    }
}
