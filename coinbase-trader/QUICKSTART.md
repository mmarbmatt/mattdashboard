# Quick Start - Coinbase Market Maker Dashboard

## 30-Second Setup

```bash
cd coinbase-trader
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

**That's it!** The app is ready to use with your hardcoded credentials.

## What You'll See

1. **Dashboard loads** with "Connecting to Coinbase Advanced Trade API..."
2. **Trading pair selector** appears (defaults to BTC-USD)
3. **5-second candlestick chart** displays with:
   - Real-time price action
   - Your open orders (green/red dashed lines)
   - Your recent fills (faint dashed lines)
4. **Order panels** show:
   - All open orders with prices
   - Last 5 fills with timestamps

## How to Use

### View Different Trading Pairs
```
1. Click the dropdown menu
2. Select any pair (ETH-USD, SOL-USD, etc.)
3. Chart updates automatically
```

### Monitor Your Orders
```
- Green dashed lines = BUY orders
- Red dashed lines = SELL orders
- Hover over chart for exact prices
```

### Track Your Fills
```
- Faint dashed lines on chart = recent fills
- "Recent Fills" panel shows last 5 fills
- Includes execution time and price
```

### Understand the Chart
```
- Green candles = price went up (close > open)
- Red candles = price went down (close < open)
- Taller candles = larger price movement
- Wider bars = higher volume
```

## Real-time Updates

The dashboard automatically:
- ✅ Refreshes every 5 seconds
- ✅ Fetches new orders and fills
- ✅ Updates the chart with new candles
- ✅ No manual refresh needed

## Keyboard Shortcuts

- `Ctrl+Shift+I` - Open browser developer console (for debugging)
- `F5` - Refresh page if needed

## Troubleshooting

### "Failed to connect" Error
```
→ Check your internet connection
→ Verify Coinbase API is accessible
→ Check browser console for details
```

### No Orders Showing
```
→ You may not have open orders on this pair
→ Try switching to a different pair
→ Place a test order on Coinbase
```

### Chart Not Updating
```
→ Wait 5 seconds for automatic refresh
→ Check your internet connection
→ Reload the page (F5)
```

## File Structure

```
coinbase-trader/
├── src/
│   ├── api/coinbaseApi.js          ← API client
│   ├── components/CandlestickChart.jsx ← Chart component
│   ├── App.jsx                     ← Main app
│   └── index.css                   ← Styles
├── package.json                    ← Dependencies
└── vite.config.js                  ← Build config
```

## Key Files to Know

### `src/App.jsx`
- Main application component
- Contains hardcoded credentials
- Manages data fetching and state

### `src/api/coinbaseApi.js`
- Coinbase API client
- JWT authentication
- API request methods

### `src/components/CandlestickChart.jsx`
- Chart rendering
- Order/fill overlays
- Data visualization

## Customization

### Change Update Speed
Edit `src/App.jsx` line 85:
```javascript
}, 5000); // Change to 3000 for 3 seconds, 10000 for 10 seconds
```

### Change Chart Timeframe
Edit `src/App.jsx` line 70:
```javascript
const candles = await api.getCandles(product, start, now, 5);
// 5 = 5 seconds, 60 = 1 minute, 300 = 5 minutes, etc.
```

### Change Historical Data
Edit `src/App.jsx` line 69:
```javascript
const start = now - 500; // 500 seconds = ~8 minutes
// Change to 3600 for 1 hour, 86400 for 1 day, etc.
```

## Production Deployment

For production use:

1. **Move credentials to backend**
   - Don't embed private keys in frontend
   - Use environment variables
   - Implement secure authentication

2. **Add WebSocket support**
   - Replace polling with real-time updates
   - Reduce API calls
   - Lower latency

3. **Add order placement**
   - Implement POST endpoints
   - Add order form UI
   - Add confirmation dialogs

4. **Add error recovery**
   - Implement retry logic
   - Add connection status indicator
   - Handle network failures gracefully

## Support & Documentation

- **Setup Guide**: See `SETUP_GUIDE.md`
- **Features**: See `FEATURES.md`
- **API Docs**: https://docs.cdp.coinbase.com/coinbase-app/advanced-trade-apis/overview
- **GitHub**: https://github.com/coinbase/coinbase-advanced-py

## Next Steps

1. ✅ App is running
2. ✅ View your orders and fills
3. 📊 Analyze your trading patterns
4. 🚀 Consider adding order placement
5. 🔒 Move to production with backend auth

Enjoy your market maker dashboard! 🚀

