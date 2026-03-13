#[tauri::command]
pub async fn export_wallpaper(
    _output_path: String,
) -> Result<String, String> {
    // Phase 4: Implement
    Err("Not implemented yet".to_string())
}

#[tauri::command]
pub fn get_steam_workshop_path() -> Option<String> {
    // Phase 4: Implement
    None
}
