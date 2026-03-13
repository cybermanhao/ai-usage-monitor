use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce,
};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use rand::RngCore;
use sha2::{Digest, Sha256};

use crate::error::{AppError, AppResult};

const NONCE_SIZE: usize = 12;

/// Generate a random salt for key derivation
pub fn generate_salt() -> String {
    use argon2::password_hash::SaltString;
    // Generate a proper Argon2 salt
    SaltString::generate(&mut rand::thread_rng()).to_string()
}

/// Derive a 256-bit key from password using Argon2id
pub fn derive_key_from_password(password: &str, salt: &str) -> AppResult<[u8; 32]> {
    use argon2::{password_hash::SaltString, Argon2, PasswordHasher};

    // Parse the salt string (Argon2 format like $argon2id$v=19$...)
    let salt = SaltString::new(salt)
        .map_err(|e| AppError::Crypto(format!("Invalid salt format: {}", e)))?;

    let argon2 = Argon2::default();
    let hash = argon2
        .hash_password(password.as_bytes(), &salt)
        .map_err(|e| AppError::Crypto(format!("Failed to derive key: {}", e)))?;

    let hash_output = hash.hash.ok_or_else(|| AppError::Crypto("No hash output".to_string()))?;
    let bytes = hash_output.as_bytes();

    if bytes.len() < 32 {
        // Pad if needed
        let mut key = [0u8; 32];
        key[..bytes.len()].copy_from_slice(bytes);
        Ok(key)
    } else {
        let mut key = [0u8; 32];
        key.copy_from_slice(&bytes[..32]);
        Ok(key)
    }
}

/// Derive key from machine ID (for auto-unlock without password)
pub fn derive_key_from_machine_id(salt: &str) -> AppResult<[u8; 32]> {
    // Use a fixed machine identifier combined with salt
    let machine_id = whoami::devicename();
    let mut hasher = Sha256::new();
    hasher.update(machine_id.as_bytes());
    hasher.update(salt.as_bytes());
    let result = hasher.finalize();

    let mut key = [0u8; 32];
    key.copy_from_slice(&result);
    Ok(key)
}

/// Encrypt plaintext using AES-256-GCM
/// Returns (ciphertext_base64, nonce_base64)
pub fn encrypt(plaintext: &str, key: &[u8; 32]) -> AppResult<(String, String)> {
    let cipher = Aes256Gcm::new_from_slice(key)
        .map_err(|e| AppError::Crypto(format!("Invalid key: {}", e)))?;

    let mut nonce_bytes = [0u8; NONCE_SIZE];
    rand::thread_rng().fill_bytes(&mut nonce_bytes);
    let nonce = Nonce::from_slice(&nonce_bytes);

    let ciphertext = cipher
        .encrypt(nonce, plaintext.as_bytes())
        .map_err(|e| AppError::Crypto(format!("Encryption failed: {}", e)))?;

    Ok((
        BASE64.encode(ciphertext),
        BASE64.encode(nonce_bytes),
    ))
}

/// Decrypt ciphertext using AES-256-GCM
pub fn decrypt(ciphertext_base64: &str, nonce_base64: &str, key: &[u8; 32]) -> AppResult<String> {
    let cipher = Aes256Gcm::new_from_slice(key)
        .map_err(|e| AppError::Crypto(format!("Invalid key: {}", e)))?;

    let ciphertext = BASE64
        .decode(ciphertext_base64)
        .map_err(|e| AppError::Crypto(format!("Invalid ciphertext: {}", e)))?;

    let nonce_bytes = BASE64
        .decode(nonce_base64)
        .map_err(|e| AppError::Crypto(format!("Invalid nonce: {}", e)))?;

    let nonce = Nonce::from_slice(&nonce_bytes);

    let plaintext = cipher
        .decrypt(nonce, ciphertext.as_ref())
        .map_err(|e| AppError::Crypto(format!("Decryption failed: {}", e)))?;

    String::from_utf8(plaintext).map_err(|e| AppError::Crypto(format!("Invalid UTF-8: {}", e)))
}
