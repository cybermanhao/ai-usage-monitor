// Claude Session Manager - Background Script
// Supports multiple Chrome profiles

const COOKIE_NAME = 'sessionKey';
const DOMAIN = '.claude.ai';

// Store current session keys in chrome.storage
let sessionKeys = {};

// Load session keys from storage on startup
chrome.storage.local.get(['sessionKeys'], (result) => {
  if (result.sessionKeys) {
    sessionKeys = result.sessionKeys;
    console.log('Loaded session keys:', Object.keys(sessionKeys));
  }
});

// Save session keys to storage
function saveSessionKeys() {
  chrome.storage.local.set({ sessionKeys });
  console.log('Saved session keys:', Object.keys(sessionKeys));
}

// Get all Chrome profiles
async function getProfiles() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['profiles'], (result) => {
      resolve(result.profiles || {});
    });
  });
}

// Fetch sessionKey from a specific profile
async function fetchSessionKeyFromProfile(storeId) {
  return new Promise((resolve, reject) => {
    chrome.cookies.get(
      { url: 'https://claude.ai', name: COOKIE_NAME, storeId: storeId },
      (cookie) => {
        if (cookie && cookie.value) {
          resolve(cookie.value);
        } else {
          resolve(null);
        }
      }
    );
  });
}

// Get list of all profiles with their names
async function getProfileList() {
  // List of default profile names (Chrome uses numbers internally)
  // For now, we'll just use "Default" and "Profile 2", "Profile 3", etc.
  const profiles = [];

  // Try the default profile first
  const defaultKey = await fetchSessionKeyFromProfile('default');
  if (defaultKey) {
    profiles.push({ id: 'default', name: 'Default', hasKey: true });
  }

  // Try profile 2
  const profile2Key = await fetchSessionKeyFromProfile('1');
  if (profile2Key) {
    profiles.push({ id: '1', name: 'Profile 2', hasKey: true });
  }

  // Try profile 3
  const profile3Key = await fetchSessionKeyFromProfile('2');
  if (profile3Key) {
    profiles.push({ id: '2', name: 'Profile 3', hasKey: true });
  }

  return profiles;
}

// Fetch current sessionKey from cookies (default profile)
async function fetchCurrentSessionKey() {
  return fetchSessionKeyFromProfile('default');
}

// Fetch current user's email from claude.ai
async function fetchCurrentEmail() {
  return new Promise((resolve) => {
    chrome.cookies.get(
      { url: 'https://claude.ai', name: 'sessionKey' },
      async (cookie) => {
        if (!cookie || !cookie.value) {
          resolve(null);
          return;
        }

        // Try to fetch user info from API
        try {
          const response = await fetch('https://claude.ai/api/bootstrap', {
            headers: {
              'cookie': `sessionKey=${cookie.value}`,
              'anthropic-client-platform': 'web_claude_ai'
            }
          });
          if (response.ok) {
            const data = await response.json();
            if (data.user) {
              resolve(data.user.email || data.user.name || 'Unknown');
              return;
            }
          }
        } catch (e) {
          console.log('Failed to fetch email:', e);
        }

        resolve(null);
      }
    );
  });
}

// Add current session to storage
async function addCurrentSession(name, profileId = 'default') {
  const sessionKey = await fetchSessionKeyFromProfile(profileId);
  if (!sessionKey) {
    return { success: false, error: 'Not logged in to Claude.ai' };
  }

  // Try to get email
  const email = await fetchCurrentEmail();

  sessionKeys[name] = sessionKey;
  saveSessionKeys();
  return { success: true, email };
}

// Remove a session
function removeSession(name) {
  delete sessionKeys[name];
  saveSessionKeys();
}

// Get all sessions (names only)
function getSessions() {
  return Object.keys(sessionKeys);
}

// Get a specific session key
function getSessionKey(name) {
  return sessionKeys[name] || null;
}

// Get all session keys (for export)
function getAllKeys() {
  return sessionKeys;
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'getSessions') {
    sendResponse({ sessions: getSessions() });
  } else if (message.action === 'addSession') {
    addCurrentSession(message.name, message.profileId || 'default').then(sendResponse);
    return true;
  } else if (message.action === 'removeSession') {
    removeSession(message.name);
    sendResponse({ success: true });
  } else if (message.action === 'getSessionKey') {
    sendResponse({ sessionKey: getSessionKey(message.name) });
  } else if (message.action === 'getAllKeys') {
    // For export functionality
    sendResponse({ keys: sessionKeys });
  }
});

// Refresh session key from cookies (called periodically)
async function refreshSession(name) {
  const sessionKey = await fetchCurrentSessionKey();
  if (sessionKey && sessionKeys[name]) {
    sessionKeys[name] = sessionKey;
    saveSessionKeys();
  }
}

// Refresh all sessions periodically
setInterval(() => {
  Object.keys(sessionKeys).forEach(name => refreshSession(name));
}, 60000); // Every minute
