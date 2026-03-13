# AI 用量与计费 API 文档索引

各大模型提供商的用量/计费 API 分为两大类：

---

## 一、订阅用量类（Usage & Billing API）

通过 API 查询 token 消耗量、调用次数、费用等，供内部统计分析使用。

### Anthropic (Claude)

**Usage & Cost Admin API**

- 文档：https://platform.claude.com/docs/en/build-with-claude/administration-api
- 需要 Admin API Key（`sk-ant-admin...`，组织 admin 角色才能创建）
- 个人账号不可用，需要组织账号

#### 核心端点

| 端点 | 说明 |
|------|------|
| `GET /v1/organizations/usage_report/messages` | 查询 token 消耗报告 |
| `GET /v1/organizations/cost_report` | 查询费用报告（USD，单位：分） |

#### Usage API 关键参数

- `starting_at` / `ending_at`：时间范围（ISO 8601）
- `bucket_width`：聚合粒度，`1m` / `1h` / `1d`
- `group_by[]`：分组维度，可选 `model` / `workspace_id` / `api_key_id` / `service_tier` / `inference_geo` / `speed`
- `models[]`：按模型过滤
- `api_key_ids[]`：按 API Key 过滤
- `workspace_ids[]`：按工作空间过滤

#### 时间粒度限制

| 粒度 | 默认桶数 | 最大桶数 |
|------|---------|---------|
| `1m` | 60 | 1440 |
| `1h` | 24 | 168 |
| `1d` | 7 | 31 |

#### 数据新鲜度
- 通常在 API 请求完成后 5 分钟内可见
- 建议轮询频率：最多每分钟一次

#### 注意事项
- Priority Tier 费用不在 cost 端点中，需通过 usage 端点的 `service_tier=priority` 追踪
- Workbench 使用的 `api_key_id` 为 `null`
- 默认工作空间的 `workspace_id` 为 `null`

---

### MiniMax

**文档入口：** https://platform.minimax.io/docs/llms.txt

MiniMax 提供多模态 API，目前暂无独立的 Usage/Cost Admin API 文档记录。
支持模型：
- 文本：MiniMax-M2.5 / M2.5-highspeed / M2.1 / M2.1-highspeed / M2
- 语音：speech-2.8-hd / speech-2.8-turbo / speech-2.6-hd / speech-2.6-turbo 等
- 视频：MiniMax-Hailuo-2.3 / MiniMax-Hailuo-02
- 图像：image-01
- 音乐：music-2.0

---

## 二、云平台计费类（Cloud Billing API）

通过云厂商计费系统查询 AI 服务消费，适用于通过云平台（而非直连 API）调用模型的场景。

### Google Cloud（Vertex AI / Gemini API）

#### 1. Service Usage API

**文档：** https://docs.cloud.google.com/service-usage/docs/reference/rest

Service Usage API 是 Google Cloud 用来查询服务启用状态和配额使用情况的官方 API。

##### 基础信息

| 项目 | 值 |
|------|-----|
| API 版本 | v1 |
| 基础 URL | `https://serviceusage.googleapis.com` |
| 认证方式 | OAuth 2.0 / Service Account |

##### 核心端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/v1/projects/{project}/services` | GET | 列出项目中已启用的服务 |
| `/v1/projects/{project}/services/{service}` | GET | 获取特定服务的详细信息 |
| `/v1/projects/{project}/services/{service}/consumerQuotaMetrics` | GET | 查询服务的配额使用量 |
| `/v1/projects/{project}/services/{service}/quotas` | GET | 查询服务的配额限制 |

##### 查询 Gemini API 使用情况

Gemini API 在 Google Cloud 中对应的服务名称为 `aiplatform.googleapis.com`（Vertex AI）或 `generativelanguage.googleapis.com`。

```bash
# 列出项目中启用的 AI 相关服务
GET https://serviceusage.googleapis.com/v1/projects/{PROJECT_ID}/services?filter=state:ENABLED%20AND%20name:aiplatform

# 查询 Vertex AI 配额使用量
GET https://serviceusage.googleapis.com/v1/projects/{PROJECT_ID}/services/aiplatform.googleapis.com/consumerQuotaMetrics

# 查询特定配额的用量（如在线预测请求数）
GET https://serviceusage.googleapis.com/v1/projects/{PROJECT_ID}/services/aiplatform.googleapis.com/consumerQuotaMetrics/{metricName}
```

##### 认证方式

1. **Service Account（推荐）**
   - 创建服务账号并授予 `Service Usage Viewer` 角色
   - 使用 Google Auth 库进行认证（各语言 SDK 支持）

2. **OAuth 2.0**
   - 需要用户授权，适用于交互式应用

##### 配额指标示例

Service Usage API 可以查询的典型配额指标包括：
- `aiplatform.googleapis.com/prediction_requests`（在线预测请求数）
- `aiplatform.googleapis.com/online_prediction_token_count`（在线预测 token 数）
- `aiplatform.googleapis.com/endpoint_request_bytes`（端点请求字节数）

> 注意：Service Usage API 主要查询**配额使用量**，不直接提供**费用金额**。如需获取实际费用，需结合 Cloud Billing API 或 BigQuery 账单导出。

---

#### 2. Cloud Billing API

- 文档：https://cloud.google.com/billing/docs/reference/rest
- 核心端点：`GET /v1/projects/{projectId}/billingInfo`
- 推荐方案：将账单导出到 BigQuery，按 `service.description` 过滤 Vertex AI 费用

---

#### 3. Service Usage API 与 Cloud Billing API 的关系

| 维度 | Service Usage API | Cloud Billing API |
|------|-------------------|-------------------|
| 主要用途 | 查询服务启用状态、配额使用量 | 查询账单信息、费用金额 |
| 数据类型 | 配额指标（请求数、token 数等） | 费用金额（USD） |
| 实时性 | 接近实时 | 通常有延迟（数小时） |
| 适用场景 | 配额监控、限额预警 | 成本分析、预算控制 |

**推荐组合方案：**
1. 使用 **Service Usage API** 监控 API 调用量、配额消耗
2. 使用 **Cloud Billing API + BigQuery** 导出获取实际费用
3. 两者结合实现用量与费用的完整监控

> 待补充：Azure OpenAI / AWS Bedrock 等云平台计费 API

---

## 三方集成方案

以下平台提供开箱即用的 Claude 用量监控集成（无需自建）：

| 平台 | 特点 |
|------|------|
| CloudZero | 云成本智能，支持预测 |
| Datadog | LLM 可观测性，自动链路追踪 |
| Grafana Cloud | 无代理集成，开箱即用仪表盘 |
| Honeycomb | OpenTelemetry，高级查询 |
| Vantage | FinOps 平台，LLM 成本分析 |

---

## 本项目集成计划

| 提供商 | 类型 | 状态 |
|--------|------|------|
| Anthropic | Usage Admin API | 待开发 |
| MiniMax | 待确认 Usage API | 待调研 |
| Google Cloud | Billing API / BigQuery | 待开发 |
| Gemini (Google) | Service Usage API + Cloud Billing | 待开发 |
