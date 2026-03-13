use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use tokio::sync::Mutex;

use crate::chrome_cookie::{fetch_session_info, fetch_usage_with_key};

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct ClaudeSession {
    pub org_id: String,
    pub email: String,
    #[serde(skip)]
    pub session_key: String,
}

#[derive(Debug, serde::Serialize, serde::Deserialize)]
pub struct ClaudePlanUsage {
    pub five_hour_utilization: f64,
    pub five_hour_resets_at: String,
    pub seven_day_utilization: f64,
    pub seven_day_resets_at: String,
}

pub type ClaudeAuthState = Arc<Mutex<Option<ClaudeSession>>>;

// ── 打开浏览器 ───────────────────────────────────────────────────────────────

/// 打开系统默认浏览器到 claude.ai
#[tauri::command]
pub async fn open_claude_ai() -> Result<(), String> {
    let url = "https://claude.ai";
    open::that(url).map_err(|e| format!("Failed to open browser: {}", e))
}

// ── 手动导入 sessionKey ───────────────────────────────────────────────────

/// 用户手动输入 sessionKey，导入并获取账号信息
#[tauri::command]
pub async fn import_session_key(
    app: AppHandle,
    state: tauri::State<'_, ClaudeAuthState>,
    session_key: String,
) -> Result<ClaudeSession, String> {
    // 用 sessionKey 拿账号信息
    let (email, org_id) = fetch_session_info(&session_key).await?;

    let session = ClaudeSession {
        org_id,
        email,
        session_key,
    };

    // 存储 & 通知前端
    *state.lock().await = Some(session.clone());
    let _ = app.emit("claude-auth-success", &session);

    Ok(ClaudeSession {
        org_id: session.org_id,
        email: session.email,
        session_key: String::new(),
    })
}

// ── 获取用量 ──────────────────────────────────────────────────────────────

/// 用存储的 sessionKey 直接请求 claude.ai，无需 WebView
#[tauri::command]
pub async fn fetch_claude_plan_usage(
    state: tauri::State<'_, ClaudeAuthState>,
) -> Result<ClaudePlanUsage, String> {
    let session = state
        .lock()
        .await
        .clone()
        .ok_or("Not logged in. Please sync from browser first.")?;

    let json =
        fetch_usage_with_key(&session.session_key, &session.org_id).await?;

    parse_usage_response(&json)
}

fn parse_usage_response(v: &serde_json::Value) -> Result<ClaudePlanUsage, String> {
    Ok(ClaudePlanUsage {
        five_hour_utilization: v["five_hour"]["utilization"].as_f64().unwrap_or(0.0),
        five_hour_resets_at: v["five_hour"]["resets_at"]
            .as_str()
            .unwrap_or("")
            .to_string(),
        seven_day_utilization: v["seven_day"]["utilization"].as_f64().unwrap_or(0.0),
        seven_day_resets_at: v["seven_day"]["resets_at"]
            .as_str()
            .unwrap_or("")
            .to_string(),
    })
}

// ── 其他命令 ──────────────────────────────────────────────────────────────

#[tauri::command]
pub async fn get_claude_session(
    state: tauri::State<'_, ClaudeAuthState>,
) -> Result<Option<ClaudeSession>, String> {
    // 不暴露 session_key 给前端（序列化时跳过敏感字段）
    Ok(state.lock().await.as_ref().map(|s| ClaudeSession {
        org_id: s.org_id.clone(),
        email: s.email.clone(),
        session_key: String::new(), // 前端不需要
    }))
}

#[tauri::command]
pub async fn logout_claude(
    app: AppHandle,
    state: tauri::State<'_, ClaudeAuthState>,
) -> Result<(), String> {
    *state.lock().await = None;
    let _ = app.emit("claude-auth-logout", ());
    Ok(())
}
