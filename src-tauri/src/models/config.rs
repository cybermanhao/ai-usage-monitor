use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppConfig {
    pub refresh_interval_secs: u64,
    pub theme: Theme,
    pub local_server_port: u16,
    pub cost_alert_threshold: Option<f64>,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            refresh_interval_secs: 300, // 5 minutes
            theme: Theme::NeonDark,
            local_server_port: 8765,
            cost_alert_threshold: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Theme {
    NeonDark,
    Sakura,
    Cyber,
}

impl Theme {
    pub fn as_str(&self) -> &'static str {
        match self {
            Theme::NeonDark => "neon-dark",
            Theme::Sakura => "sakura",
            Theme::Cyber => "cyber",
        }
    }
}
