import { useState, useEffect, useRef, useMemo, useCallback, memo, startTransition } from 'react';
import './App.css';
import CandlestickChart from './components/CandlestickChart';
import PnLTracker from './components/PnLTracker';
import PnLDashboard from './components/PnLDashboard';
import CredentialsModal from './components/CredentialsModal';
import CoinbaseAPI from './api/coinbaseApi';
import credentialsStorage from './utils/credentialsStorage';
import useSessionManager from './hooks/useSessionManager';

// Optimized product selector - only show popular pairs by default
const ProductSelector = memo(({ productId, products, onChange, loading }) => {
  const [showAll, setShowAll] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Popular pairs to show by default
  const popularPairs = useMemo(() => [
    'BTC-USD', 'ETH-USD', 'SOL-USD', 'USDC-USD', 'DOGE-USD',
    'XRP-USD', 'ADA-USD', 'AVAX-USD', 'MATIC-USD', 'LINK-USD'
  ], []);

  // Filter products based on search or show popular/all
  const filteredProducts = useMemo(() => {
    if (searchTerm) {
      return products.filter(p =>
        p.product_id.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    if (showAll) {
      return products;
    }
    // Show popular pairs that exist in products
    return products.filter(p => popularPairs.includes(p.product_id));
  }, [products, searchTerm, showAll, popularPairs]);

  // Handle search input change
  const handleSearchChange = useCallback((e) => {
    const value = e.target.value;
    setSearchTerm(value);

    // Check for exact match (case-insensitive)
    const exactMatch = products.find(p =>
      p.product_id.toLowerCase() === value.toLowerCase()
    );

    if (exactMatch) {
      // Auto-select if exact match found
      onChange({ target: { value: exactMatch.product_id } });
      setSearchTerm(''); // Clear search after selection
    }
  }, [products, onChange]);

  // Handle Enter key in search box
  const handleSearchKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && filteredProducts.length > 0) {
      // Select the first filtered product
      onChange({ target: { value: filteredProducts[0].product_id } });
      setSearchTerm(''); // Clear search after selection
    }
  }, [filteredProducts, onChange]);

  // Handle dropdown change
  const handleDropdownChange = useCallback((e) => {
    onChange(e);
    setSearchTerm(''); // Clear search when selecting from dropdown
  }, [onChange]);

  console.log('ProductSelector render', filteredProducts.length, 'products');

  return (
    <div className="bg-gray-900 p-4 rounded-lg mb-6 border border-gray-700">
      <label className="block text-sm font-bold mb-2">Select Trading Pair:</label>
      <div className="flex gap-2 items-center flex-wrap">
        <input
          type="text"
          placeholder="Type pair name or search..."
          value={searchTerm}
          onChange={handleSearchChange}
          onKeyDown={handleSearchKeyDown}
          className="px-4 py-2 bg-gray-800 border border-gray-700 rounded text-white w-64"
        />
        <select
          value={productId}
          onChange={handleDropdownChange}
          className="px-4 py-2 bg-gray-800 border border-gray-700 rounded text-white cursor-pointer hover:bg-gray-700 transition-colors w-48"
        >
          {filteredProducts.map((prod) => (
            <option key={prod.product_id} value={prod.product_id}>
              {prod.product_id}
            </option>
          ))}
        </select>
        <button
          onClick={() => setShowAll(!showAll)}
          className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm"
        >
          {showAll ? 'Show Popular' : `Show All (${products.length})`}
        </button>
        {loading && <span className="text-sm text-gray-400">Loading...</span>}
        {searchTerm && filteredProducts.length > 0 && (
          <span className="text-xs text-gray-400">
            {filteredProducts.length} match{filteredProducts.length !== 1 ? 'es' : ''} (press Enter to select first)
          </span>
        )}
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  // Only re-render if products array actually changed (initial load)
  return prevProps.products === nextProps.products;
});

ProductSelector.displayName = 'ProductSelector';

function App() {
  const [isConnected, setIsConnected] = useState(false);
  const [productId, setProductId] = useState('BTC-USD');
  const [products, setProducts] = useState([]);
  const [priceData, setPriceData] = useState([]); // Real-time price points instead of candles
  const [openOrders, setOpenOrders] = useState([]);
  const [fills, setFills] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [currentPrice, setCurrentPrice] = useState(0);
  const [credentials, setCredentials] = useState(null);
  const [showCredentialsModal, setShowCredentialsModal] = useState(false);
  const [accounts, setAccounts] = useState([]);
  const apiRef = useRef(null);
  const updateIntervalRef = useRef(null);

  // Extract position size from balance API for session manager
  const positionSizeFromBalance = useMemo(() => {
    if (!accounts || accounts.length === 0 || !productId) {
      return null;
    }
    const baseCurrency = productId.split('-')[0];
    const account = accounts.find(acc => {
      const currency = acc.currency || '';
      return currency.toUpperCase() === baseCurrency.toUpperCase();
    });
    if (account) {
      return parseFloat(account.available_balance?.value || account.balance?.value || 0);
    }
    return null;
  }, [accounts, productId]);

  // Use session manager to get session data for screenshot
  const sessionData = useSessionManager(fills, currentPrice, productId, positionSizeFromBalance);
  const lastFillsUpdateRef = useRef(0); // Track last fills update time
  const lastOrdersUpdateRef = useRef(0); // Track last orders update time
  const lastAccountsUpdateRef = useRef(0); // Track last accounts update time
  const maxPricePoints = useRef(300); // Keep last 300 price points (5 minutes at 1-second intervals)

  // Load credentials on mount
  useEffect(() => {
    const savedCredentials = credentialsStorage.loadCredentials();
    if (savedCredentials) {
      setCredentials(savedCredentials);
    } else {
      setShowCredentialsModal(true);
    }
  }, []);

  // Initialize API when credentials are available
  useEffect(() => {
    if (!credentials) return;

    const initializeAPI = async () => {
      try {
        const api = new CoinbaseAPI(credentials.keyName, credentials.privateKey);
        apiRef.current = api;

        // Fetch available products
        const prodsResponse = await api.getProducts();
        // The Python SDK returns {products: [...], num_products: ..., pagination: ...}
        const prods = prodsResponse.products || [];
        setProducts(prods);
        setIsConnected(true);
        setError('');
      } catch (err) {
        setError('Failed to connect: ' + err.message);
        setIsConnected(false);
      }
    };

    initializeAPI();
  }, [credentials]);

  const fetchData = useCallback(async (api, product, isUpdate = false) => {
    try {
      if (!isUpdate) setLoading(true);

      const now = Date.now();

      // Only fetch orders every 5 seconds (they rarely change)
      const shouldFetchOrders = now - lastOrdersUpdateRef.current > 5000;

      // Only fetch fills every 3 seconds (reduce API load)
      const shouldFetchFills = now - lastFillsUpdateRef.current > 3000;

      // Only fetch accounts every 5 seconds (for balance detection)
      const shouldFetchAccounts = now - lastAccountsUpdateRef.current > 5000;

      // Always fetch ticker for real-time price
      const requests = [api.getProductTicker(product)];

      if (shouldFetchOrders) {
        requests.push(api.getOpenOrders(product));
      }
      if (shouldFetchFills) {
        requests.push(api.getOrderFills(product, 500)); // Increased to 500 to capture all session fills
      }
      if (shouldFetchAccounts) {
        requests.push(api.getAccounts());
      }

      const responses = await Promise.all(requests);

      // Extract responses based on what was fetched
      let tickerResponse = responses[0];
      let ordersResponse = null;
      let fillsResponse = null;
      let accountsResponse = null;
      let responseIdx = 1;

      if (shouldFetchOrders) {
        ordersResponse = responses[responseIdx++];
      }
      if (shouldFetchFills) {
        fillsResponse = responses[responseIdx++];
      }
      if (shouldFetchAccounts) {
        accountsResponse = responses[responseIdx++];
      }

      // Process orders only if fetched
      if (ordersResponse) {
        const newOrders = ordersResponse.orders || [];
        console.log(`[${new Date().toLocaleTimeString()}] Fetched ${newOrders.length} orders`);
        setOpenOrders(newOrders);
        lastOrdersUpdateRef.current = now;
      }

      // Process fills only if fetched
      if (fillsResponse) {
        const fillsData = fillsResponse.fills || [];
        const sortedFills = fillsData.sort((a, b) => {
          const timeA = new Date(a.trade_time || a.created_at).getTime();
          const timeB = new Date(b.trade_time || b.created_at).getTime();
          return timeB - timeA;
        });
        console.log(`[${new Date().toLocaleTimeString()}] Fetched ${sortedFills.length} fills`);
        setFills(sortedFills);
        lastFillsUpdateRef.current = now;
      }

      // Process accounts only if fetched
      if (accountsResponse) {
        const accountsData = accountsResponse.accounts || [];
        console.log(`[${new Date().toLocaleTimeString()}] Fetched ${accountsData.length} accounts`);
        setAccounts(accountsData);
        lastAccountsUpdateRef.current = now;
      }

      // Process ticker data - add new price point to the chart
      if (tickerResponse && tickerResponse.price) {
        const timestamp = Date.now() / 1000; // Current timestamp in seconds
        const price = parseFloat(tickerResponse.price);
        const volume = parseFloat(tickerResponse.volume_24_h || 0);

        console.log(`[${new Date().toLocaleTimeString()}] Price: ${price}`);

        // Update current price for PnL tracking
        setCurrentPrice(price);

        setPriceData(prev => {
          const newPoint = {
            timestamp: timestamp,
            time: new Date(timestamp * 1000).toLocaleTimeString(),
            price: price,
            volume: volume,
            open: price,
            high: price,
            low: price,
            close: price
          };

          // Add new point and keep only the most recent maxPricePoints
          const updated = [...prev, newPoint];
          return updated.slice(-maxPricePoints.current);
        });
      }

      setError('');
    } catch (err) {
      // Don't show error if request was cancelled (user switched coins)
      if (err.message !== 'Request cancelled') {
        setError('Failed to fetch data: ' + err.message);
      }
    } finally {
      if (!isUpdate) setLoading(false);
    }
  }, []);

  // Auto-update effect that responds to productId changes
  useEffect(() => {
    if (!apiRef.current || !isConnected) return;

    // Clear existing interval
    if (updateIntervalRef.current) {
      clearInterval(updateIntervalRef.current);
    }

    // Fetch data immediately for the current product
    fetchData(apiRef.current, productId, false);

    // Set up interval to refresh every 2 seconds (mark as update to prevent loading spinner)
    // This reduces API load while still providing real-time updates
    updateIntervalRef.current = setInterval(() => {
      fetchData(apiRef.current, productId, true);
    }, 2000);

    // Cleanup on unmount or when productId changes
    return () => {
      if (updateIntervalRef.current) {
        clearInterval(updateIntervalRef.current);
      }
    };
  }, [productId, isConnected]);

  const handleProductChange = useCallback((e) => {
    const newProduct = e.target.value;
    console.log('Product change:', newProduct);

    // Notify API of product change (will cancel pending requests if product changed)
    if (apiRef.current) {
      apiRef.current.setProductId(newProduct);
    }

    // Use startTransition to keep UI responsive
    startTransition(() => {
      // Immediately update the UI
      setProductId(newProduct);
      // Clear any pending data to show we're switching
      setPriceData([]);
      setOpenOrders([]);
      setFills([]);
      setError(''); // Clear any previous errors
    });
  }, []);



  const handleCredentialsSubmitted = (newCredentials) => {
    setCredentials(newCredentials);
    setShowCredentialsModal(false);
  };

  const handleLogout = () => {
    credentialsStorage.clearCredentials();
    setCredentials(null);
    setIsConnected(false);
    setProducts([]);
    setPriceData([]);
    setOpenOrders([]);
    setFills([]);
    setShowCredentialsModal(true);
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      {showCredentialsModal && (
        <CredentialsModal onCredentialsSubmitted={handleCredentialsSubmitted} />
      )}

      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-4xl font-bold">Coinbase Market Maker Dashboard</h1>
          {credentials && (
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md text-sm font-medium transition"
            >
              Logout
            </button>
          )}
        </div>

        {!isConnected ? (
          <div className="bg-gray-900 p-6 rounded-lg mb-6 border border-gray-700">
            <h2 className="text-xl font-bold mb-4">Connecting to Coinbase Advanced Trade API...</h2>
            <p className="text-gray-400">Initializing connection...</p>
            {error && <p className="text-red-400 mt-4">{error}</p>}
          </div>
        ) : (
          <>
            {/* Product Selector */}
            <ProductSelector
              productId={productId}
              products={products}
              onChange={handleProductChange}
              loading={loading}
            />

            {/* PnL Tracker */}
            <PnLTracker
              currentPrice={currentPrice}
              fills={fills}
              productId={productId}
              accounts={accounts}
            />

            {/* Chart - Always render, just update data */}
            <CandlestickChart
              data={priceData}
              openOrders={openOrders}
              fills={fills}
              productId={productId}
              onClearChart={() => setPriceData([])}
              sessionData={sessionData}
              currentPrice={currentPrice}
            />

            {/* PnL Dashboard - Universal tracking */}
            <PnLDashboard isVisible={true} />

            {loading && (
              <div className="text-center py-4 text-gray-400 text-sm">
                Updating data...
              </div>
            )}

            {error && <p className="text-red-400 mt-4">{error}</p>}
          </>
        )}
      </div>
    </div>
  );
}

export default App;
