# Dashboard Redesign Specification

## Goal

Redesign Dashboard page layout to display providers in groups, expanded if has data, collapsed if empty.

## User Requirements

1. Dashboard displays providers in groups (Claude.ai, MiniMax, Anthropic, OpenAI)
2. Focus on Claude Pro and MiniMax Coding Plan
3. Move sessionKey input from Dashboard to Settings page
4. Show prompt on main interface when session expires

## UI Layout

```
┌─────────────────────────────────────────────────┐
│  Dashboard                          [刷新按钮]   │
├─────────────────────────────────────────────────┤
│  ┌───────────────────────────────────────────┐  │
│  │ ▼ Claude.ai (Pro)           ● 已登录      │  │
│  │   5小时窗口: ████████████ 100% 剩余 0%     │  │
│  │   7天滚动:   █████▌        45% 剩余 55%   │  │
│  │   账号: xxx@email.com                      │  │
│  └───────────────────────────────────────────┘  │
│                                                 │
│  ┌───────────────────────────────────────────┐  │
│  │ ▼ MiniMax Coding Plan       ● 已登录      │  │
│  │   余额: $85.00   已用: $15.00  积分: 200  │  │
│  └───────────────────────────────────────────┘  │
│                                                 │
│  ┌───────────────────────────────────────────┐  │
│  │ ▶ Anthropic (API)          展开查看详情   │  │
│  └───────────────────────────────────────────┘  │
└─────────────────────────────────────────────────┘
```

## Changes

### 1. Dashboard Component Refactoring

- Create `ProviderCard` component: expandable/collapsible provider card
- Display grouped by provider
- Default expand if has data, default collapse if empty
- Expand/collapse state NOT persisted (resets on page refresh)
- Keep existing `ClaudePlanCard` sub-component styles

### 2. Settings Page Changes

- Move sessionKey input from Dashboard to Settings page
- Reuse existing `useClaudePlan` hook
- Display login status and account info
- Keep existing sessionKey acquisition instructions

### 3. Session Expiration Handling

- Display session expiration prompt on Dashboard
- Provide quick link to Settings page
- Distinguish three states:
  - Not logged in: Show "Please login to Claude.ai first"
  - Logged in: Show normal data
  - Expired: Show "Session expired, please re-authenticate"

### 4. Data Refresh & Error Handling

- Manual refresh button (keep existing behavior)
- Loading state: Show loading indicator
- Error handling: Show error message for network errors, API timeouts
- Auto-polling can be added later (not in current version)

## Component Structure

```
Dashboard.tsx
└── ProviderCard (loop by provider, conditional rendering)
    ├── ClaudeProCard - states: loggedIn/notLoggedIn/expired/loading/error
    ├── MiniMaxCard - states: loggedIn/notLoggedIn/loading/error
    └── ApiProviderCard (Anthropic/OpenAI) - display Key status and usage summary
```

### Component Props

```typescript
// ClaudeProCard
props: {
  session: ClaudeSession | null
  usage: ClaudePlanUsage | null
  loading: boolean
  error: string | null
}

// MiniMaxCard
props: {
  data: CodingPlanRemain | null
  loading: boolean
  error: string | null
}

// ApiProviderCard
props: {
  provider: 'anthropic' | 'openai'
  keys: ApiKeySummary[]
  usage: UsageRecord[]
  loading: boolean
}
```

## Card Data Display

### ClaudeProCard
- States: loggedIn/notLoggedIn/expired/loading/error
- Logged in shows:
  - 5-hour window utilization + remaining % + reset time
  - 7-day rolling utilization + remaining % + reset time
  - Logged in account email
- Not logged in/expired: Show prompt text + link to Settings button

### MiniMaxCard
- States: loggedIn/notLoggedIn/loading/error
- Logged in shows:
  - Remaining balance (remain_balance)
  - Used balance (used_balance)
  - Credits (remain_credit)

### ApiProviderCard
- API Key status (configured/not configured)
- 7-day usage summary (total tokens)
- Model distribution (tokens per model)

## State Management

- Reuse existing `useClaudePlan` hook
- Reuse existing `useCodingPlanRemain` hook
- API Key usage data via `useUsageData`
- Session expiration detection: Via fetchClaudePlanUsage returning error

### Session Expiration Detection

- When fetchClaudePlanUsage returns error with message containing "expired" or "401" or "unauthorized", treat as expired
- Show expiration prompt to user

## State Definitions

| State | Description |
|-------|-------------|
| Loading | Requesting data, show loading indicator |
| LoggedIn | Data request successful, has valid data |
| NotLoggedIn | No credentials configured (sessionKey or API Key) |
| Expired | Credentials exist but invalid (API returns error) |
| NoData | Request successful but returns empty data |
| Error | Network error, API error, etc. |

## Error Handling

| Error Type | Handling |
|------------|----------|
| Network Error | Show "Network error, please check connection" |
| API Timeout | Show "Request timeout, please retry" |
| Session Expired | Show "Session expired, please re-authenticate" |

## Responsive Behavior

- Desktop: Full width cards as shown in wireframe
- Mobile: Cards stack vertically, full width
- No horizontal scrolling required

## Acceptance Criteria

1. Dashboard displays providers in groups (Claude.ai, MiniMax, Anthropic, OpenAI)
2. Claude Pro shows 5-hour window and 7-day rolling usage
3. MiniMax Coding Plan shows balance, used, and credits
4. Show prompt and Settings link when session not logged in or expired
5. Settings page allows sessionKey input
6. Providers with data default expanded, without data default collapsed
7. Show loading indicator during data fetch
8. Show error message on API request error
