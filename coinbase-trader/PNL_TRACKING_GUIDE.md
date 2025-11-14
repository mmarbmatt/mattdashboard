# 📊 Detailed PnL Tracking System

## Overview

The application now includes a comprehensive PnL tracking system that monitors your trading performance across all sessions and coins. All data persists in browser localStorage and updates in real-time.

## Features

### 1. **Universal PnL Dashboard**
Located at the bottom of the trading interface, displays:

- **Total PnL**: Cumulative profit/loss across all sessions and coins
- **Total Sessions**: Number of completed trading sessions
- **Win Rate**: Percentage of profitable sessions
- **Average PnL**: Mean profit/loss per session
- **Best Trade**: Highest single session profit
- **Worst Trade**: Lowest single session loss
- **Win/Loss Count**: Total winning and losing sessions

### 2. **Per-Coin Breakdown**
Tracks performance for each trading pair:

- **Coin Name**: Trading pair (e.g., BTC-USD, ETH-USD)
- **Total PnL**: Cumulative profit/loss for that coin
- **Session Count**: Number of sessions for that coin
- **Win Rate**: Win percentage for that specific coin

### 3. **Session History**
Expandable list showing all completed sessions with:

- **Session Number**: Sequential ID
- **Coin**: Trading pair
- **PnL**: Profit/loss amount
- **Start Time**: When the session began

## How It Works

### Session Lifecycle

1. **Start Session**: Click "Start Session" in the PnL Tracker
   - Session begins tracking fills
   - Data saved to localStorage

2. **Trade**: Execute buy/sell orders
   - Fills are tracked in real-time
   - PnL updates continuously

3. **Stop Session**: Click "Stop Session"
   - Session is saved to history
   - Statistics are updated
   - Per-coin breakdown is calculated
   - Session remains visible in history

4. **Reset Session**: Click "Reset" to clear current session
   - Clears session data
   - Does NOT affect historical data

### Data Storage

- **Current Session**: Stored in `cbview_trading_session` localStorage key
- **Historical Data**: Stored in `cbview_pnl_history` localStorage key
- **Persistence**: All data persists across browser reloads and app restarts

## Metrics Explained

### Win Rate
```
Win Rate = (Winning Sessions / Total Sessions) × 100
```
Shows what percentage of your sessions were profitable.

### Average PnL
```
Average PnL = Total PnL / Total Sessions
```
Shows your average profit/loss per session.

### Per-Coin Statistics
Each coin tracks:
- Total PnL across all sessions for that coin
- Number of sessions traded
- Win rate specific to that coin

## Using the Dashboard

### View Universal Stats
The top section shows your overall performance at a glance.

### Expand Per-Coin Details
Click on any coin in the "Per-Coin Breakdown" section to see detailed stats for that trading pair.

### View Session History
Click "Session History" to expand/collapse the list of all completed sessions. Sessions are shown in reverse chronological order (newest first).

### Clear History
Click "Clear History" button to reset all historical data. **Warning**: This cannot be undone.

## Color Coding

- **Green**: Profitable (positive PnL)
- **Red**: Loss-making (negative PnL)
- **Gray**: Neutral or no data
- **Blue**: Session count
- **Purple**: Win rate percentage

## Tips for Effective Tracking

1. **Use Sessions Consistently**: Start/stop sessions for each trading strategy or time period
2. **Monitor Per-Coin Performance**: Identify which coins are most profitable for you
3. **Track Win Rate**: Aim to improve your win rate over time
4. **Review Best/Worst Trades**: Learn from your best and worst performing sessions
5. **Regular Reviews**: Check the dashboard regularly to identify trends

## Technical Details

### Files Involved

- `src/utils/pnlHistoryStorage.js` - Manages historical data storage
- `src/components/PnLDashboard.jsx` - Dashboard UI component
- `src/hooks/useSessionManager.js` - Session management (updated to save history)

### Data Structure

```javascript
{
  sessions: [
    {
      id: "session_1234567890",
      productId: "BTC-USD",
      startTime: 1234567890000,
      endTime: 1234567900000,
      pnlPercent: 2.5,
      pnlAbsolute: 150.00,
      fills: [...],
      totalQuantity: 0.5,
      entryPrice: 45000
    }
  ],
  coins: {
    "BTC-USD": {
      totalSessions: 5,
      totalPnL: 500.00,
      winCount: 3,
      lossCount: 2,
      sessions: ["session_id_1", "session_id_2", ...]
    }
  }
}
```

## Troubleshooting

### Data Not Persisting
- Check browser localStorage is enabled
- Ensure you're not in private/incognito mode
- Check browser console for errors

### Stats Not Updating
- Refresh the page
- Check that sessions are being stopped (not just paused)
- Verify fills are being recorded

### Clear All Data
To completely reset:
1. Click "Clear History" in the dashboard
2. Click "Reset" in the PnL Tracker
3. Clear browser localStorage manually if needed

