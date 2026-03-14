# Claude Session Manager Extension

## Installation

1. Open Chrome/Edge and go to `chrome://extensions/`
2. Enable "Developer mode" (top right)
3. Click "Load unpacked"
4. Select this `extension` folder

## Setup Multiple Accounts (Recommended)

### Step 1: Create Chrome Profiles
1. Click your profile icon in Chrome (top right)
2. Click "Settings"
3. Under "Profiles", click "Add profile"
4. Create profiles for each account (e.g., "Claude Work", "Claude Personal")

### Step 2: Log into Claude.ai in Each Profile
1. Switch to a profile
2. Open claude.ai and log in with one account
3. Repeat for each profile/account

### Step 3: Add Sessions to Extension
1. In each profile, click the extension icon
2. The extension automatically detects the current session
3. Enter a name (e.g., "work") and click "Add Current Session"
4. Repeat for each profile

### Step 4: Export for Tauri App
1. Click "Export to JSON"
2. Save the file

### Step 5: Import in Tauri App
1. Copy the JSON file to `%APPDATA%\ai-usage-monitor\sessions.json`
2. The app will detect available accounts automatically

## Switching Accounts

To switch between accounts:
1. Switch Chrome profile (click profile icon → select profile)
2. The extension already has all sessions saved
3. In Tauri app, select which account to use
4. No need to log out/in!

## How It Works

- Each Chrome profile has its own cookie store
- The extension reads cookies from the current profile
- Sessions are stored in Chrome's extension storage
- Export creates a JSON file with all session keys
- Tauri app reads the JSON and can switch between accounts
