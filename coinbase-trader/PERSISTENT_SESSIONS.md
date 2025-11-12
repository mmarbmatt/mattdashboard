# Persistent Trading Sessions

## Overview

The trading session system now persists across page reloads, browser restarts, and application stops. Sessions only stop tracking when you explicitly click **Reset**, not when the page reloads or the app restarts.

## How It Works

### 1. **Session Persistence**
- Session data is automatically saved to browser `localStorage` whenever it changes
- **Synchronous saves** on critical actions (Start, Stop, Reset) ensure data is saved immediately
- **Periodic saves** every 2 seconds while session is active ensure ongoing data is captured
- On page reload, the session is automatically restored from storage
- Session includes: start time, start price, all fills, PnL calculations, and position data

**Why synchronous saves?** React state updates are asynchronous and batched. If the page crashes immediately after starting a session, the state changes might not have been saved yet. By saving to localStorage synchronously before updating state, we guarantee the data is persisted even if the page crashes immediately.

### 2. **Catch-Up Functionality**
When the app restarts or data is lost:
- The system checks all available fills from the API
- It identifies any fills that occurred after the session started
- It automatically includes these fills in the session calculations
- PnL is recalculated correctly to the current price

### 3. **Crash Resilience**
- **Synchronous saves on Start/Stop/Reset** - Data is saved to localStorage immediately, before state updates
- **Periodic saves every 2 seconds** - While session is active, data is saved every 2 seconds
- **Immediate save on first change** - Any change to session data triggers an immediate save
- This means even if the page crashes 1 second after you start a session, the session data is already saved

### 4. **Session Lifecycle**

```
START SESSION
    ↓
[Data saved to localStorage IMMEDIATELY]
    ↓
[Session Active - Tracking fills and PnL]
    ↓
[Periodic saves every 2 seconds]
    ↓
    ├─→ Page Crash → Session Restored ✓
    ├─→ Page Reload → Session Restored ✓
    ├─→ Browser Restart → Session Restored ✓
    ├─→ App Stop/Start → Session Restored + Catch-up ✓
    ↓
STOP SESSION (keeps data, stops tracking)
    ↓
[Data saved to localStorage IMMEDIATELY]
    ↓
[Session Inactive - Data displayed but not updated]
    ↓
RESET SESSION (clears all data)
    ↓
[Data cleared from localStorage IMMEDIATELY]
    ↓
[Session cleared from storage]
```

## Components

### `useSessionManager` Hook
**Location:** `src/hooks/useSessionManager.js`

Main hook that manages all session logic:
- Restores session from localStorage on mount
- Persists session data on every change
- Implements catch-up logic for missed fills
- Provides session control methods

**Returns:**
```javascript
{
  sessionActive,           // boolean - is session currently tracking
  sessionStartTime,        // number - timestamp when session started
  sessionStartPrice,       // number - price when session started
  sessionFills,           // array - all fills in this session
  pnlPercent,             // number - current PnL percentage
  entryPrice,             // number - weighted average entry price
  totalQuantity,          // number - current position size
  catchUpInProgress,      // boolean - is catch-up happening
  handleStartSession,     // function - start new session
  handleStopSession,      // function - stop tracking (keep data)
  handleResetSession,     // function - clear all session data
}
```

### `sessionStorage` Utility
**Location:** `src/utils/sessionStorage.js`

Handles all localStorage operations:
- `saveSession(data)` - Save session to storage
- `loadSession()` - Load session from storage
- `clearSession()` - Delete session from storage
- `hasSession()` - Check if session exists

### `PnLTracker` Component
**Location:** `src/components/PnLTracker.jsx`

Updated to use `useSessionManager` hook instead of local state.

## Usage

### Starting a Session
1. Click **"Start Session"** button
2. Session begins tracking fills immediately
3. Data is saved to localStorage

### During Session
- Fills are automatically tracked
- PnL updates in real-time with price changes
- If data is lost, catch-up automatically restores it
- Session persists through reloads/restarts

### Stopping a Session
1. Click **"Stop Session"** button
2. Session stops tracking new fills
3. Current PnL and data remain displayed
4. Data is still saved in localStorage

### Resetting a Session
1. Click **"Reset"** button
2. All session data is cleared
3. Session is removed from localStorage
4. Ready to start a new session

## Catch-Up Example

**Scenario:** Session started at 10:00 AM with 5 fills. App crashes at 10:15 AM.

1. **Before crash:** Session has 5 fills, PnL calculated
2. **App restarts:** Session restored from localStorage with 5 fills
3. **API fetches fills:** Gets last 50 fills (includes the 5 from session + any new ones)
4. **Catch-up runs:** Identifies 3 new fills that occurred between 10:00-10:15
5. **Session updated:** Now has 8 fills total, PnL recalculated correctly

## Storage Details

### localStorage Key
```
cbview_trading_session
```

### Stored Data Structure
```javascript
{
  sessionActive: boolean,
  sessionStartTime: number,
  sessionStartPrice: number,
  sessionFills: array,
  pnlPercent: number,
  entryPrice: number,
  totalQuantity: number,
  productId: string,
  lastSaved: number,
}
```

### Storage Limits
- Browser localStorage typically allows 5-10MB per domain
- Session data is very small (usually < 100KB)
- No cleanup needed for normal usage

## Debugging

### Check Session Status
Open browser DevTools Console:
```javascript
// View current session
JSON.parse(localStorage.getItem('cbview_trading_session'))

// Clear session manually
localStorage.removeItem('cbview_trading_session')
```

### Console Logs
The system logs all operations:
```
[SessionStorage] Session saved: {...}
[SessionStorage] Session loaded: {...}
[SessionManager] Session started
[SessionManager] Catching up on missed fills...
[SessionManager] Found 3 new fills
```

## Important Notes

1. **Product-Specific:** Sessions are tied to the product (BTC-USD, ETH-USD, etc.)
   - Switching products doesn't affect the current session
   - Each product can have its own session

2. **Only Reset Clears Data:** 
   - Reloads don't clear data
   - Browser restarts don't clear data
   - Only clicking "Reset" clears data

3. **Catch-Up Accuracy:**
   - Depends on API returning sufficient historical fills
   - Default API limit is 50 fills
   - Older fills may not be available if API limit is exceeded

4. **Real-Time Updates:**
   - PnL updates every second with new price data
   - Fills update every 3 seconds from API
   - Catch-up runs automatically when fills change

## Future Enhancements

Possible improvements:
- Export session data to CSV/JSON
- Session history (multiple sessions)
- Automatic session archival
- Cloud backup of sessions
- Session notes/annotations

