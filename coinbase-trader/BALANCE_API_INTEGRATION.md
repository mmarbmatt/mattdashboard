# Balance API Integration for Position Size Detection

## Overview
This document describes the changes made to detect position sizes using the Coinbase Balance API endpoint instead of calculating from fills.

## Problem Statement
Previously, position sizes were calculated by aggregating fills (trade executions) from order history. This approach was unreliable because:
- Fills may be missed or incomplete
- Historical data might not capture all trades
- It's an indirect way to determine actual holdings

## Solution
Integrated the Coinbase Advanced Trade API's `/api/v3/brokerage/accounts` endpoint to directly query account balances and use them as the authoritative source for position sizes.

## Changes Made

### 1. Frontend API Client (`src/api/coinbaseApi.js`)
Added two new methods to fetch account data:
- `getAccounts()` - Fetches all accounts with their balances
- `getAccount(accountId)` - Fetches a specific account by ID

### 2. Backend Proxy Server (`python-server.py`)
Added two new Flask endpoints:
- `GET /api/v3/brokerage/accounts` - Returns all accounts with balances
- `GET /api/v3/brokerage/accounts/<account_id>` - Returns specific account details
- Both endpoints include caching (2-second TTL) to reduce API load

### 3. Main App Component (`src/App.jsx`)
- Added `accounts` state to store account data
- Added `lastAccountsUpdateRef` to track account fetch timing
- Updated `fetchData()` to fetch accounts every 5 seconds
- Passes `accounts` prop to PnLTracker component

### 4. PnL Tracker Component (`src/components/PnLTracker.jsx`)
- Added `accounts` prop
- Implemented `positionSizeFromBalance` calculation using `useMemo`
- Extracts base currency from product ID (e.g., "BTC" from "BTC-USD")
- Finds matching account and extracts available balance
- Passes position size to useSessionManager hook

### 5. Session Manager Hook (`src/hooks/useSessionManager.js`)
- Updated signature to accept `positionSizeFromBalance` parameter
- Modified `calculatePnL()` to accept optional position size parameter
- When balance position size is available, uses it directly instead of calculating from fills
- Still uses fills to calculate average entry price for accurate PnL calculation
- Falls back to fills-based calculation if balance data is unavailable

## Data Flow

```
Coinbase API
    ↓
python-server.py (/api/v3/brokerage/accounts)
    ↓
coinbaseApi.js (getAccounts())
    ↓
App.jsx (fetchData → setAccounts)
    ↓
PnLTracker.jsx (positionSizeFromBalance extraction)
    ↓
useSessionManager.js (calculatePnL with balance position size)
    ↓
Display: Position Size, PnL %, Entry Price
```

## Benefits
1. **Accuracy**: Position sizes are now based on actual account balances
2. **Reliability**: No longer dependent on fill history completeness
3. **Real-time**: Balances update every 5 seconds
4. **Fallback**: Still uses fills for entry price calculation
5. **Performance**: Caching reduces API calls

## Testing
To verify the integration:
1. Start the application
2. Connect with Coinbase credentials
3. Select a trading pair (e.g., BTC-USD)
4. Start a session
5. Verify that "Position Size" matches your actual account balance for that currency
6. Check browser console for debug logs: `[PnLTracker] Position size from balance API`

## API Response Format
The accounts endpoint returns data in this format:
```json
{
  "accounts": [
    {
      "uuid": "...",
      "name": "BTC Wallet",
      "currency": "BTC",
      "available_balance": {
        "value": "0.5",
        "currency": "BTC"
      },
      "balance": {
        "value": "0.5",
        "currency": "BTC"
      }
    }
  ]
}
```

