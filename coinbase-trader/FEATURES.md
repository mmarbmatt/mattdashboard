# Coinbase Market Maker Dashboard - Features

## Core Features

### 1. Real-time 5-Second Candlestick Charts
- Displays OHLCV (Open, High, Low, Close, Volume) data
- Updates every 5 seconds automatically
- Shows ~8 minutes of historical data (last 100 candles)
- Green candles for bullish (close > open)
- Red candles for bearish (close < open)
- Volume displayed as semi-transparent bars

### 2. Open Orders Visualization
- **Real-time overlay** of your open orders on the chart
- **Color-coded reference lines**:
  - Green dashed lines = BUY orders
  - Red dashed lines = SELL orders
- **Order details panel** showing:
  - Order side (BUY/SELL)
  - Order size
  - Order price
  - Order ID
- Updates automatically as orders are placed/cancelled

### 3. Order Fills Tracking
- **Recent fills displayed** as faint reference lines on chart
- **Fills panel** showing:
  - Fill side (BUY/SELL)
  - Fill size
  - Fill price
  - Execution timestamp
- Shows last 5 fills for quick reference
- Accurate to the second

### 4. Multi-Pair Support
- **Dropdown selector** for any Coinbase trading pair
- **Instant switching** between pairs
- **Separate data** maintained for each pair
- Includes all major pairs: BTC-USD, ETH-USD, SOL-USD, etc.

### 5. Real-time Updates
- **Automatic refresh** every 5 seconds
- **No manual refresh needed** - data flows continuously
- **Efficient polling** to minimize API calls
- **Error handling** with user-friendly messages

## Technical Implementation

### Authentication
- **JWT-based authentication** using EC256 signing
- **Organization ID** and **Private Key** for secure API access
- **Automatic token generation** for each API request
- **2-minute token expiry** for security

### API Integration
- **Coinbase Advanced Trade API** integration
- Fetches:
  - Open orders with real-time status
  - Order fills with execution details
  - 5-second candlestick data
  - Available trading pairs
- **Error handling** with detailed error messages

### Chart Rendering
- **Recharts library** for professional charting
- **Custom candlestick shapes** for accurate OHLC visualization
- **Reference lines** for orders and fills
- **Interactive tooltips** showing detailed candle data
- **Responsive design** that adapts to screen size

### UI/UX
- **Dark theme** optimized for trading
- **Professional color scheme** (green for buys, red for sells)
- **Tailwind CSS** for responsive styling
- **Real-time status indicators**
- **Organized information panels**

## Data Displayed

### Chart Section
- Trading pair name
- 5-second candlestick chart
- Price range (high/low)
- Volume information
- Order overlays
- Fill overlays

### Open Orders Panel
- Number of open orders
- For each order:
  - Side (BUY/SELL)
  - Size
  - Price
  - Order ID
- Color-coded by side

### Recent Fills Panel
- Number of total fills
- Last 5 fills showing:
  - Side (BUY/SELL)
  - Size
  - Price
  - Execution time

## Performance Characteristics

- **Update Frequency**: Every 5 seconds
- **Historical Data**: ~8 minutes (100 candles)
- **API Calls**: ~3 per update cycle (orders, fills, candles)
- **Response Time**: <1 second typically
- **Memory Usage**: Minimal (only current pair data)

## Market Maker Use Cases

### 1. Order Monitoring
- See all open orders at a glance
- Verify order placement
- Monitor order prices relative to market

### 2. Fill Analysis
- Track execution prices
- Monitor fill frequency
- Analyze fill timing

### 3. Price Action Monitoring
- Watch real-time price movement
- See volume patterns
- Identify support/resistance levels

### 4. Multi-Pair Trading
- Switch between pairs instantly
- Monitor multiple markets
- Manage orders across pairs

### 5. Risk Management
- Visual confirmation of order placement
- Real-time position monitoring
- Quick pair switching for risk adjustment

## Browser Compatibility

- Chrome/Chromium (recommended)
- Firefox
- Safari
- Edge
- Any modern browser with ES6+ support

## System Requirements

- Node.js 16+
- npm or yarn
- Modern web browser
- Internet connection
- Coinbase Advanced Trade API credentials

## Limitations & Notes

- **Frontend-based**: Credentials are in frontend code (development only)
- **Polling-based**: Uses REST API polling, not WebSocket (can be upgraded)
- **Rate limiting**: Subject to Coinbase API rate limits
- **Historical data**: Limited to ~8 minutes of candles
- **Single pair**: Shows one pair at a time (can be extended to multi-pair)

## Future Enhancement Opportunities

- WebSocket integration for real-time updates
- Order placement UI
- Multiple pairs on one screen
- Advanced charting indicators
- Trade analytics and statistics
- Backend proxy for production security
- Mobile responsive improvements
- Dark/light theme toggle
- Custom alert system
- Trade history export

