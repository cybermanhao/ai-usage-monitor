/// 从 Chrome / Edge 的本地 cookie 数据库读取 claude.ai 的 sessionKey
///
/// Chrome 从 v80 起 cookie 加密流程（Windows）：
///   1. Local State 文件里的 `os_crypt.encrypted_key`（Base64）
///      = "DPAPI" 前缀(5字节) + DPAPI 密文
///   2. 用 Windows DPAPI 解密 → 得到 32 字节 AES-256-GCM 主密钥
///   3. 每条 cookie 的 encrypted_value：
///      "v10" / "v11" (3字节) | nonce (12字节) | ciphertext+tag
///   4. 用主密钥 + nonce 做 AES-256-GCM 解密

use std::fs;
use std::path::PathBuf;

use aes_gcm::aead::Aead;
use aes_gcm::{Aes256Gcm, Key, KeyInit, Nonce};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use rusqlite::{Connection, OpenFlags};

// ── DPAPI（仅 Windows）─────────────────────────────────────────────────────

#[cfg(windows)]
fn dpapi_decrypt(ciphertext: &[u8]) -> Result<Vec<u8>, String> {
    use windows::Win32::Foundation::{LocalFree, HLOCAL};
    use windows::Win32::Security::Cryptography::{CryptUnprotectData, CRYPT_INTEGER_BLOB};

    unsafe {
        let mut input = CRYPT_INTEGER_BLOB {
            cbData: ciphertext.len() as u32,
            pbData: ciphertext.as_ptr() as *mut u8,
        };
        let mut output = CRYPT_INTEGER_BLOB {
            cbData: 0,
            pbData: std::ptr::null_mut(),
        };

        CryptUnprotectData(
            &mut input,
            None,
            None,
            None,
            None,
            0,
            &mut output,
        )
        .map_err(|e| format!("DPAPI decrypt failed: {e}"))?;

        let data =
            std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec();
        LocalFree(HLOCAL(output.pbData as _));
        Ok(data)
    }
}

#[cfg(not(windows))]
fn dpapi_decrypt(_ciphertext: &[u8]) -> Result<Vec<u8>, String> {
    Err("DPAPI is only available on Windows".into())
}

// ── 读取 Chrome 的 AES 主密钥 ──────────────────────────────────────────────

fn read_chrome_master_key(profile_dir: &PathBuf) -> Result<Vec<u8>, String> {
    let local_state_path = profile_dir.join("Local State");
    let json_str = fs::read_to_string(&local_state_path)
        .map_err(|e| format!("Cannot read Local State: {e}"))?;

    let json: serde_json::Value =
        serde_json::from_str(&json_str).map_err(|e| format!("Parse Local State: {e}"))?;

    let b64_key = json["os_crypt"]["encrypted_key"]
        .as_str()
        .ok_or("os_crypt.encrypted_key not found")?;

    let encrypted = B64.decode(b64_key).map_err(|e| format!("Base64 decode: {e}"))?;

    // 前 5 字节是 ASCII "DPAPI"
    if encrypted.len() < 5 || &encrypted[..5] != b"DPAPI" {
        return Err("Invalid encrypted_key prefix".into());
    }

    dpapi_decrypt(&encrypted[5..])
}

// ── AES-256-GCM 解密单条 cookie ───────────────────────────────────────────

fn decrypt_cookie_value(master_key: &[u8], encrypted_value: &[u8]) -> Result<String, String> {
    // 格式：version(3) | nonce(12) | ciphertext+tag
    if encrypted_value.len() < 3 + 12 + 1 {
        return Err("Cookie value too short".into());
    }
    let prefix = &encrypted_value[..3];
    if prefix != b"v10" && prefix != b"v11" && prefix != b"v20" {
        return Err(format!("Unknown cookie version: {:?}", prefix));
    }

    let nonce_bytes = &encrypted_value[3..15];
    let ciphertext = &encrypted_value[15..];

    let key = Key::<Aes256Gcm>::from_slice(master_key);
    let cipher = Aes256Gcm::new(key);
    let nonce = Nonce::from_slice(nonce_bytes);

    let plaintext = cipher
        .decrypt(nonce, ciphertext)
        .map_err(|e| format!("AES-GCM decrypt: {e}"))?;

    String::from_utf8(plaintext).map_err(|e| format!("UTF-8: {e}"))
}

// ── 查询 SQLite ────────────────────────────────────────────────────────────

/// Copy a file that may be locked by Chrome/Edge.
/// Uses Windows API with FILE_SHARE_READ|WRITE|DELETE to read while browser holds the file.
#[cfg(windows)]
fn copy_locked_file(src: &PathBuf, dst: &PathBuf) -> Result<(), String> {
    use std::io::{Read, Write};
    use std::os::windows::ffi::OsStrExt;

    // Try standard copy first (works if browser isn't running)
    if fs::copy(src, dst).is_ok() {
        return Ok(());
    }

    // Fallback: use Windows API to open with full sharing
    use windows::Win32::Foundation::{CloseHandle, GENERIC_READ, INVALID_HANDLE_VALUE};
    use windows::Win32::Storage::FileSystem::{
        CreateFileW, FILE_ATTRIBUTE_NORMAL, FILE_SHARE_DELETE, FILE_SHARE_READ,
        FILE_SHARE_WRITE, OPEN_EXISTING, ReadFile,
    };

    let src_wide: Vec<u16> = src.as_os_str().encode_wide().chain(std::iter::once(0)).collect();

    unsafe {
        let handle = CreateFileW(
            windows::core::PCWSTR(src_wide.as_ptr()),
            GENERIC_READ.0,
            FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
            None,
            OPEN_EXISTING,
            FILE_ATTRIBUTE_NORMAL,
            None,
        );

        let handle = match handle {
            Ok(h) if h != INVALID_HANDLE_VALUE => h,
            Ok(_) => return Err("Invalid handle".into()),
            Err(e) => return Err(format!("Open locked file: {}", e)),
        };

        // Read entire file into memory using smaller chunks
        let mut data = Vec::new();
        let mut buffer = vec![0u8; 65536];

        loop {
            let mut bytes_read = 0u32;
            let slice = unsafe { std::slice::from_raw_parts_mut(buffer.as_mut_ptr(), buffer.len()) };
            let result = ReadFile(handle, Some(slice), Some(&mut bytes_read), None);

            if bytes_read == 0 {
                break;
            }

            data.extend_from_slice(&buffer[..bytes_read as usize]);

            if result.is_err() {
                break;
            }
        }

        let _ = CloseHandle(handle);

        // Write to temp file
        let mut writer = fs::File::create(dst)
            .map_err(|e| format!("Create temp file: {}", e))?;
        writer.write_all(&data)
            .map_err(|e| format!("Write temp file: {}", e))?;
    }

    Ok(())
}

#[cfg(not(windows))]
fn copy_locked_file(src: &PathBuf, dst: &PathBuf) -> Result<(), String> {
    fs::copy(src, dst).map(|_| ()).map_err(|e| format!("Copy cookies DB: {e}"))
}

/// 尝试从 Cookies 或其 journal/wal 文件读取
fn try_read_cookie_file(cookies_db: &PathBuf, master_key: &[u8]) -> Result<String, String> {
    // 先尝试直接读取 Cookies
    if let Ok(key) = query_single_cookie_file(cookies_db, master_key) {
        return Ok(key);
    }

    // 尝试 Cookies-journal 文件
    let journal = cookies_db.with_extension("db-journal");
    if journal.exists() {
        if let Ok(key) = query_single_cookie_file(&journal, master_key) {
            return Ok(key);
        }
    }

    // 尝试 Cookies-wal 文件
    let wal = cookies_db.with_extension("db-wal");
    if wal.exists() {
        if let Ok(key) = query_single_cookie_file(&wal, master_key) {
            return Ok(key);
        }
    }

    Err("No valid cookie file found".into())
}

fn query_single_cookie_file(cookies_db: &PathBuf, master_key: &[u8]) -> Result<String, String> {
    // SQLite 文件可能被 Chrome 锁定，先复制到临时目录
    let tmp = std::env::temp_dir().join("claude_cookies_tmp.db");
    copy_locked_file(cookies_db, &tmp)?;

    let conn = Connection::open_with_flags(
        &tmp,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .map_err(|e| format!("Open cookies DB: {e}"))?;

    let mut stmt = conn
        .prepare(
            "SELECT encrypted_value FROM cookies
             WHERE host_key IN ('.claude.ai', 'claude.ai')
               AND name = 'sessionKey'
             LIMIT 1",
        )
        .map_err(|e| format!("Prepare SQL: {e}"))?;

    let encrypted_value: Vec<u8> = stmt
        .query_row([], |row| row.get(0))
        .map_err(|e| format!("Query sessionKey: {e}"))?;

    let _ = fs::remove_file(&tmp);

    decrypt_cookie_value(master_key, &encrypted_value)
}

// ── 各浏览器的路径候选 ────────────────────────────────────────────────────

struct BrowserPaths {
    name: &'static str,
    profile_dir: PathBuf, // 含 "Local State" 的目录
    cookies_db: PathBuf,  // 含 "Cookies" 的路径
}

fn browser_candidates() -> Vec<BrowserPaths> {
    let local = dirs::data_local_dir().unwrap_or_default();
    let roaming = dirs::data_dir().unwrap_or_default();

    vec![
        // Chrome - 先尝试新的 Network\Cookies，再尝试旧的 Cookies
        BrowserPaths {
            name: "Chrome",
            profile_dir: local.join("Google/Chrome/User Data"),
            cookies_db: local.join("Google/Chrome/User Data/Default/Network/Cookies"),
        },
        BrowserPaths {
            name: "Chrome (old)",
            profile_dir: local.join("Google/Chrome/User Data"),
            cookies_db: local.join("Google/Chrome/User Data/Default/Cookies"),
        },
        // Edge - 先尝试新的 Network\Cookies，再尝试旧的 Cookies
        BrowserPaths {
            name: "Edge",
            profile_dir: local.join("Microsoft/Edge/User Data"),
            cookies_db: local.join("Microsoft/Edge/User Data/Default/Network/Cookies"),
        },
        BrowserPaths {
            name: "Edge (old)",
            profile_dir: local.join("Microsoft/Edge/User Data"),
            cookies_db: local.join("Microsoft/Edge/User Data/Default/Cookies"),
        },
        BrowserPaths {
            name: "Chrome Beta",
            profile_dir: local.join("Google/Chrome Beta/User Data"),
            cookies_db: local.join("Google/Chrome Beta/User Data/Default/Network/Cookies"),
        },
        BrowserPaths {
            name: "Brave",
            profile_dir: local.join("BraveSoftware/Brave-Browser/User Data"),
            cookies_db: local
                .join("BraveSoftware/Brave-Browser/User Data/Default/Network/Cookies"),
        },
        // macOS
        BrowserPaths {
            name: "Chrome (macOS)",
            profile_dir: roaming
                .join("../Library/Application Support/Google/Chrome")
                .canonicalize()
                .unwrap_or_default(),
            cookies_db: roaming
                .join("../Library/Application Support/Google/Chrome/Default/Cookies")
                .canonicalize()
                .unwrap_or_default(),
        },
    ]
}

// ── 公开入口 ──────────────────────────────────────────────────────────────

#[derive(Debug)]
pub struct BrowserSession {
    pub session_key: String,
    pub browser: String,
}

/// 从系统浏览器读取 claude.ai sessionKey
pub fn read_browser_session() -> Result<BrowserSession, String> {
    let mut errors: Vec<String> = Vec::new();

    for candidate in browser_candidates() {
        if !candidate.cookies_db.exists() {
            continue;
        }

        let master_key = match read_chrome_master_key(&candidate.profile_dir) {
            Ok(k) => k,
            Err(e) => {
                errors.push(format!("{}: key error: {}", candidate.name, e));
                continue;
            }
        };

        match try_read_cookie_file(&candidate.cookies_db, &master_key) {
            Ok(session_key) => {
                return Ok(BrowserSession {
                    session_key,
                    browser: candidate.name.to_string(),
                });
            }
            Err(e) => {
                errors.push(format!("{}: {}", candidate.name, e));
            }
        }
    }

    Err(format!(
        "No sessionKey found in any browser.\nDetails:\n{}",
        if errors.is_empty() {
            "No supported browser found. Please make sure Chrome or Edge is installed.".into()
        } else {
            errors.join("\n")
        }
    ))
}

/// 用 sessionKey 向 claude.ai 拿 org_id 和 email
pub async fn fetch_session_info(session_key: &str) -> Result<(String, String), String> {
    // 使用启用压缩支持的 Client
    let client = reqwest::Client::builder()
        .gzip(true)
        .brotli(true)
        .deflate(true)
        .build()
        .map_err(|e| format!("Create client: {}", e))?;

    let resp = client
        .get("https://claude.ai/api/bootstrap")
        .header("cookie", format!("sessionKey={}", session_key))
        .header("user-agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
        .header("accept", "*/*")
        .header("referer", "https://claude.ai/")
        .header("anthropic-client-platform", "web_claude_ai")
        .send()
        .await
        .map_err(|e| format!("Network error: {e}"))?;

    let status = resp.status();
    if !status.is_success() {
        let body = resp.text().await.unwrap_or_default();
        return Err(format!("claude.ai returned {}. Body: {}", status, &body[..body.len().min(500)]));
    }

    let text = resp.text().await.map_err(|e| format!("Read response: {e}"))?;
    let json: serde_json::Value = serde_json::from_str(&text).map_err(|e| format!("Parse JSON: {e}. Response: {}", &text[..text.len().min(200)]))?;

    let email = json["account"]["email_address"]
        .as_str()
        .ok_or("email_address not found")?
        .to_string();

    let org_id = json["account"]["memberships"][0]["organization"]["uuid"]
        .as_str()
        .or_else(|| json["account"]["memberships"][0]["organization"]["id"].as_str())
        .ok_or("org_id not found")?
        .to_string();

    Ok((email, org_id))
}

/// 用 sessionKey 获取 Pro 用量
pub async fn fetch_usage_with_key(
    session_key: &str,
    org_id: &str,
) -> Result<serde_json::Value, String> {
    let client = reqwest::Client::new();
    let url = format!("https://claude.ai/api/organizations/{}/usage", org_id);

    let resp = client
        .get(&url)
        .header("cookie", format!("sessionKey={}", session_key))
        .header("user-agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
        .header("accept", "application/json")
        .header("accept-language", "en-US,en;q=0.9")
        .header("referer", "https://claude.ai/")
        .header("sec-ch-ua", "\"Not_A Brand\";v=\"8\", \"Chromium\";v=\"120\", \"Google Chrome\";v=\"120\"")
        .header("sec-ch-ua-mobile", "?0")
        .header("sec-ch-ua-platform", "\"Windows\"")
        .header("anthropic-client-platform", "web_claude_ai")
        .send()
        .await
        .map_err(|e| format!("Network error: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Usage API returned {}. Session may have expired.", resp.status()));
    }

    resp.json().await.map_err(|e| format!("Parse: {e}"))
}
