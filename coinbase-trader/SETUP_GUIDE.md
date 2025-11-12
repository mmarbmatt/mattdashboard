# Coinbase Market Maker Dashboard - Setup Guide

## Overview

This is a real-time trading dashboard for market makers using the Coinbase Advanced Trade API. It displays:
- **Live 5-second candlestick charts** for any trading pair
- **Open orders** as reference lines on the chart
- **Order fills** with execution prices and timestamps
- **Real-time updates** every 5 seconds

## Quick Start

### 1. Installation

```bash
cd coinbase-trader
npm install
npm run dev
```

The app will start at `http://localhost:5173`

### 2. Authentication

The app uses **JWT authentication** with your Coinbase API credentials. The credentials are hardcoded in `src/App.jsx`:

```javascript
const ORGANIZATION_ID = 'organizations/f6c4dca5-5af1-47a9-bdd5-a5fba184f657/apiKeys/6ad62d20-6bfc-42f7-a617-4ae9b31fd6e8';
const PRIVATE_KEY = `-----BEGIN EC PRIVATE KEY-----
...
-----END EC PRIVATE KEY-----`;
```

### 3. Using the Dashboard

1. **Select a Trading Pair**: Use the dropdown to choose any pair available on Coinbase (BTC-USD, ETH-USD, etc.)
2. **View Chart**: The 5-second candlestick chart displays the last ~8 minutes of price data
3. **Monitor Orders**: 
   - Green dashed lines = BUY orders
   - Red dashed lines = SELL orders
   - Faint dashed lines = Recent fills
4. **Order Details**: Scroll down to see:
   - Open Orders list with prices and sizes
   - Recent Fills with execution times

## Features

### Real-time Updates
- Data refreshes every 5 seconds automatically
- Chart updates with new candles
- Orders and fills update in real-time

### Chart Visualization
- **Green Candles**: Close > Open (bullish)
- **Red Candles**: Close < Open (bearish)
- **Volume**: Semi-transparent bars showing trading volume
- **Reference Lines**: Overlays for your orders and fills

### Multi-Pair Support
- Switch between any trading pair instantly
- Data automatically refreshes for the new pair
- Maintains separate order/fill data per pair

## API Integration

### Endpoints Used
- `GET /api/v1/orders` - Fetch open orders and fills
- `GET /api/v1/products/{product_id}/candles` - Fetch 5-second candles
- `GET /api/v1/products` - List available trading pairs

### Authentication Method
Uses **JWT (JSON Web Token)** with EC256 signing:
1. Creates a JWT with your organization ID
2. Signs it with your private key
3. Sends it as Bearer token in Authorization header

## Customization

### Change Update Frequency
Edit `src/App.jsx`, line 85:
```javascript
updateIntervalRef.current = setInterval(() => {
  fetchData(api, productId);
}, 5000); // Change 5000 to desired milliseconds
```

### Change Candle Timeframe
Edit `src/App.jsx`, line 70:
```javascript
const candles = await api.getCandles(product, start, now, 5); // 5 = 5 seconds
// Options: 5, 15, 60, 300, 900, 3600, 21600, 86400
```

### Change Historical Data Range
Edit `src/App.jsx`, line 69:
```javascript
const start = now - 500; // 500 seconds ago (~8 minutes)
// Adjust to show more/less historical data
```

## Troubleshooting

### "Failed to connect" Error
- Verify your API credentials are correct
- Check that your API key has `wallet:orders:read` permission
- Ensure your IP is whitelisted in Coinbase API settings

### No Orders/Fills Showing
- Make sure you have open orders or recent fills on the selected pair
- Try switching to a different pair
- Check browser console for error messages

### Chart Not Updating
- Verify the connection is still active
- Check your internet connection
- Reload the page

### CORS Issues
- The API calls are made from the browser
- Ensure Coinbase API allows requests from your domain
- For production, consider using a backend proxy

## Security Notes

⚠️ **Important**:
- Your private key is embedded in the frontend code
- This is suitable for development/testing only
- For production, use a backend server to handle authentication
- Never commit credentials to version control
- Consider using environment variables for sensitive data

## Development

### Project Structure
```
src/
├── api/
│   └── coinbaseApi.js       # Coinbase API client with JWT auth
├── components/
│   └── CandlestickChart.jsx # Chart component with order overlays
├── App.jsx                  # Main app component
├── App.css                  # App styles
└── index.css                # Global styles with Tailwind
```

### Technologies
- **React 18** - UI framework
- **Vite** - Build tool
- **Recharts** - Charting library
- **Tailwind CSS** - Styling
- **Axios** - HTTP client
- **jose** - JWT signing and verification

## Future Enhancements

- [ ] WebSocket support for real-time price updates
- [ ] Order placement directly from the UI
- [ ] Multiple chart timeframes
- [ ] Advanced order analytics
- [ ] Portfolio performance tracking
- [ ] Price alerts
- [ ] Trade data export to CSV
- [ ] Backend proxy for secure authentication

## Support

For issues with the Coinbase API, refer to:
- [Coinbase Advanced Trade API Docs](https://docs.cdp.coinbase.com/coinbase-app/advanced-trade-apis/overview)
- [API Authentication Guide](https://docs.cdp.coinbase.com/coinbase-app/docs/trade/rest-auth)

