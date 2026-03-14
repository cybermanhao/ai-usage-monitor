mod chrome_cookie;
mod claude_auth;
mod commands;
mod crypto;
mod error;
mod models;
mod provider;
mod storage;

use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
};

use claude_auth::{
    fetch_claude_plan_usage, get_claude_session, import_session_key, load_sessions_from_file,
    logout_claude, open_claude_ai, switch_session, ClaudeAuthState,
};
use commands::{
    add_api_key, delete_api_key, export_wallpaper, fetch_all_usage, fetch_coding_plan_remain,
    fetch_usage, get_api_key, get_cached_usage, get_config, get_steam_workshop_path,
    initialize_app, is_initialized, list_api_keys, set_master_password, test_api_key,
    unlock_with_password, update_config,
};
use storage::{CacheStorage, ConfigStorage, KeyStorage};

pub struct AppState {
    pub key_storage: KeyStorage,
    pub config_storage: ConfigStorage,
    pub cache_storage: CacheStorage,
    pub master_password: Mutex<String>,
}

fn get_app_data_dir() -> PathBuf {
    dirs::data_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("ai-usage-monitor")
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app_data_dir = get_app_data_dir();

    let state = AppState {
        key_storage: KeyStorage::new(app_data_dir.clone()),
        config_storage: ConfigStorage::new(app_data_dir.clone()),
        cache_storage: CacheStorage::new(app_data_dir),
        master_password: Mutex::new(String::new()),
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .manage(state)
        .manage(ClaudeAuthState::new(tokio::sync::Mutex::new(None)))
        .setup(|app| {
            // Create tray menu
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let show = MenuItem::with_id(app, "show", "Show Window", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &quit])?;

            // Build tray icon
            let _tray = TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "quit" => {
                        app.exit(0);
                    }
                    "show" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                })
                .build(app)?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            add_api_key,
            list_api_keys,
            delete_api_key,
            get_api_key,
            unlock_with_password,
            set_master_password,
            is_initialized,
            initialize_app,
            get_config,
            update_config,
            fetch_usage,
            fetch_all_usage,
            get_cached_usage,
            test_api_key,
            fetch_coding_plan_remain,
            export_wallpaper,
            get_steam_workshop_path,
            // Claude Pro 订阅额度（手动导入）
            open_claude_ai,
            import_session_key,
            get_claude_session,
            logout_claude,
            fetch_claude_plan_usage,
            // 多 session 管理
            load_sessions_from_file,
            switch_session,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
