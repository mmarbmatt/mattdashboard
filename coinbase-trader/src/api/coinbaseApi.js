import axios from 'axios';

// Use local proxy server to avoid CORS issues
const API_BASE_URL = 'http://localhost:3001';

class CoinbaseAPI {
  constructor(keyName, privateKey) {
    this.keyName = keyName;
    this.privateKey = privateKey;
    this.credentialsSet = false;
    this.abortController = null;
    this.currentProductId = null;
  }

  // Cancel any pending requests
  cancelPendingRequests() {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  }

  // Set the current product and cancel requests if it changed
  setProductId(productId) {
    if (this.currentProductId !== productId) {
      this.currentProductId = productId;
      this.cancelPendingRequests();
    }
  }

  // Get abort signal for current requests
  getAbortSignal() {
    // Create a new abort controller if we don't have one
    if (!this.abortController) {
      this.abortController = new AbortController();
    }
    return this.abortController.signal;
  }

  async setCredentials() {
    if (this.credentialsSet) return;

    try {
      await axios.post(`${API_BASE_URL}/auth/set-credentials`, {
        keyName: this.keyName,
        keyId: this.keyId,
        privateKey: this.privateKey,
      });
      this.credentialsSet = true;
      console.log('[CoinbaseAPI] Credentials set on backend');
    } catch (error) {
      console.error('[CoinbaseAPI] Failed to set credentials:', error.message);
      throw error;
    }
  }

  async makeRequest(method, endpoint, data = null) {
    try {
      // Ensure credentials are set on backend before making requests
      if (!this.credentialsSet) {
        await this.setCredentials();
      }

      const signal = this.getAbortSignal();

      const response = await axios({
        method,
        url: `${API_BASE_URL}${endpoint}`,
        headers: {
          'Content-Type': 'application/json',
        },
        data: data || undefined,
        signal: signal,
      });
      return response.data;
    } catch (error) {
      // Don't throw error if request was cancelled
      if (axios.isCancel(error)) {
        console.log('Request cancelled');
        throw new Error('Request cancelled');
      }

      // Extract meaningful error message
      let errorMessage = error.message;

      if (error.response) {
        // Server responded with error status
        const status = error.response.status;
        const data = error.response.data;

        // If data is an object with error property, use that
        if (typeof data === 'object' && data.error) {
          errorMessage = `API Error (${status}): ${typeof data.error === 'string' ? data.error : JSON.stringify(data.error)}`;
        } else if (typeof data === 'string') {
          // If it's HTML or plain text, truncate it
          errorMessage = `API Error (${status}): ${data.substring(0, 200)}`;
        } else {
          errorMessage = `API Error (${status}): ${error.response.statusText}`;
        }
      } else if (error.request) {
        // Request made but no response
        errorMessage = 'No response from server';
      }

      console.error('API Error:', errorMessage);
      throw new Error(errorMessage);
    }
  }

  async getOpenOrders(productId) {
    return this.makeRequest('GET', `/api/v3/brokerage/orders/historical/batch?product_id=${productId}&order_status=OPEN`);
  }

  async getOrderFills(productId, limit = 100) {
    return this.makeRequest('GET', `/api/v3/brokerage/orders/historical/fills?product_id=${productId}&limit=${limit}`);
  }

  async getCandles(productId, start, end, granularity = 5) {
    // granularity in seconds: ONE_MINUTE, FIVE_MINUTE, FIFTEEN_MINUTE, THIRTY_MINUTE, ONE_HOUR, TWO_HOUR, SIX_HOUR, ONE_DAY
    // For 5 seconds, we'll use ONE_MINUTE as the closest option (5 second granularity may not be available)
    const granularityMap = {
      5: 'ONE_MINUTE',
      60: 'ONE_MINUTE',
      300: 'FIVE_MINUTE',
      900: 'FIFTEEN_MINUTE',
      1800: 'THIRTY_MINUTE',
      3600: 'ONE_HOUR',
      7200: 'TWO_HOUR',
      21600: 'SIX_HOUR',
      86400: 'ONE_DAY'
    };
    const granularityStr = granularityMap[granularity] || 'ONE_MINUTE';
    return this.makeRequest('GET', `/api/v3/brokerage/products/${productId}/candles?start=${start}&end=${end}&granularity=${granularityStr}`);
  }

  async getProductTicker(productId) {
    return this.makeRequest('GET', `/api/v3/brokerage/products/${productId}/ticker`);
  }

  async getProducts() {
    return this.makeRequest('GET', '/api/v3/brokerage/products');
  }

  async getAccounts() {
    return this.makeRequest('GET', '/api/v3/brokerage/accounts');
  }

  async getAccount(accountId) {
    return this.makeRequest('GET', `/api/v3/brokerage/accounts/${accountId}`);
  }
}

export default CoinbaseAPI;

