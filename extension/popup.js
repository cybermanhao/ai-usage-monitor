// Popup script for Claude Session Manager

const sessionList = document.getElementById('sessionList');
const sessionNameInput = document.getElementById('sessionName');
const addBtn = document.getElementById('addBtn');
const messageDiv = document.getElementById('message');
const currentEmailDiv = document.getElementById('currentEmail');

// Load sessions on popup open
loadSessions();
detectCurrentUser();

function loadSessions() {
  chrome.runtime.sendMessage({ action: 'getSessions' }, (response) => {
    renderSessions(response.sessions || []);
  });
}

async function detectCurrentUser() {
  // Try to detect current logged in user
  try {
    const response = await fetch('https://claude.ai/api/bootstrap', {
      headers: {
        'anthropic-client-platform': 'web_claude_ai'
      }
    });
    if (response.ok) {
      const data = await response.json();
      if (data.user) {
        currentEmailDiv.textContent = `Current account: ${data.user.email || data.user.name || 'Unknown'}`;
        currentEmailDiv.style.display = 'block';
        return;
      }
    }
  } catch (e) {
    console.log('Failed to detect user:', e);
  }
  currentEmailDiv.textContent = 'Not logged in to Claude.ai';
  currentEmailDiv.style.display = 'block';
}

function renderSessions(sessions) {
  if (sessions.length === 0) {
    sessionList.innerHTML = '<li class="empty">No accounts saved.<br>Click "Add Current Session" to save.</li>';
    return;
  }

  sessionList.innerHTML = sessions.map(name => `
    <li class="session-item">
      <span class="session-name">${escapeHtml(name)}</span>
      <button class="btn-danger" data-name="${escapeHtml(name)}">Delete</button>
    </li>
  `).join('');

  // Add delete handlers
  sessionList.querySelectorAll('.btn-danger').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const name = e.target.dataset.name;
      deleteSession(name);
    });
  });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function showMessage(text, isError = false) {
  messageDiv.innerHTML = `<div class="${isError ? 'error' : 'success'}">${text}</div>`;
  setTimeout(() => {
    messageDiv.innerHTML = '';
  }, 3000);
}

// Add current session
addBtn.addEventListener('click', async () => {
  const name = sessionNameInput.value.trim();
  if (!name) {
    // Use email as name if no name provided
    const emailMatch = currentEmailDiv.textContent.match(/account: (.+)/);
    if (emailMatch) {
      // Use part of email as name
      name = emailMatch[1].split('@')[0];
    } else {
      showMessage('Please enter a name', true);
      return;
    }
  }

  addBtn.disabled = true;
  addBtn.textContent = 'Adding...';

  const result = await chrome.runtime.sendMessage({ action: 'addSession', name });

  addBtn.disabled = false;
  addBtn.textContent = 'Add Current Session';

  if (result.success) {
    showMessage(result.email ? `Added: ${result.email}` : 'Session saved!');
    sessionNameInput.value = '';
    loadSessions();
  } else {
    showMessage(result.error || 'Failed to save session', true);
  }
});

// Also allow Enter key
sessionNameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    addBtn.click();
  }
});

// Delete session
async function deleteSession(name) {
  await chrome.runtime.sendMessage({ action: 'removeSession', name });
  loadSessions();
}

// Export sessions to JSON file
document.getElementById('exportBtn').addEventListener('click', async () => {
  const response = await chrome.runtime.sendMessage({ action: 'getAllKeys' });
  const keys = response.keys || {};

  const blob = new Blob([JSON.stringify(keys, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = 'claude-sessions.json';
  a.click();

  URL.revokeObjectURL(url);
  showMessage('Sessions exported!');
});
