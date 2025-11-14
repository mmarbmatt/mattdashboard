#!/usr/bin/env python3
"""
Coinbase Advanced Trade API Proxy Server using Official Python SDK
"""

from flask import Flask, jsonify, request
from flask_cors import CORS
from coinbase.rest import RESTClient
import os
import json
import time

app = Flask(__name__)
CORS(app)

# Simple request cache to reduce API calls
request_cache = {}
CACHE_TTL = 2  # Cache for 2 seconds

def get_cached_response(cache_key, ttl=CACHE_TTL):
    """Check if a cached response is still valid"""
    if cache_key in request_cache:
        cached_data, cached_time = request_cache[cache_key]
        if time.time() - cached_time < ttl:
            print(f"Cache hit for {cache_key}")
            return cached_data
    return None

def set_cached_response(cache_key, data):
    """Cache a response"""
    request_cache[cache_key] = (data, time.time())
    # Clean up old cache entries
    if len(request_cache) > 100:
        oldest_key = min(request_cache.keys(), key=lambda k: request_cache[k][1])
        del request_cache[oldest_key]

def serialize_object(obj):
    """Recursively serialize objects to dictionaries"""
    if hasattr(obj, '__dict__'):
        result = {}
        for key, value in obj.__dict__.items():
            if isinstance(value, list):
                result[key] = [serialize_object(item) for item in value]
            elif hasattr(value, '__dict__'):
                result[key] = serialize_object(value)
            else:
                result[key] = value
        return result
    return obj

# Global client - will be initialized when credentials are set
client = None

def get_client():
    """Get the current Coinbase client"""
    if client is None:
        raise RuntimeError('Credentials not set. Please set credentials first.')
    return client

@app.route('/auth/set-credentials', methods=['POST'])
def set_credentials():
    """Set API credentials"""
    global client
    try:
        data = request.get_json()
        key_name = data.get('keyName')
        private_key = data.get('privateKey')

        if not key_name or not private_key:
            return jsonify({"error": "Missing required credentials: keyName, privateKey"}), 400

        if 'BEGIN EC PRIVATE KEY' not in private_key:
            return jsonify({"error": "Invalid private key format. Must be an EC private key."}), 400

        # Initialize Coinbase client with provided credentials
        client = RESTClient(api_key=key_name, api_secret=private_key)
        print('[Auth] Credentials set successfully')
        return jsonify({"success": True, "message": "Credentials set successfully"})
    except Exception as e:
        print(f"Auth Error: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/v3/brokerage/products', methods=['GET'])
def get_products():
    """Get all trading products"""
    try:
        cache_key = "products"
        cached = get_cached_response(cache_key, ttl=10)
        if cached:
            return cached

        response = get_client().get_products()
        result = jsonify(serialize_object(response))
        set_cached_response(cache_key, result)
        return result
    except Exception as e:
        print(f"Error getting products: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/v3/brokerage/products/<product_id>/candles', methods=['GET'])
def get_candles(product_id):
    """Get candles for a product"""
    try:
        start = request.args.get('start')
        end = request.args.get('end')
        granularity = request.args.get('granularity', 'ONE_MINUTE')

        response = get_client().get_candles(
            product_id=product_id,
            start=start,
            end=end,
            granularity=granularity
        )
        return jsonify(serialize_object(response))
    except Exception as e:
        print(f"Error getting candles: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/v3/brokerage/orders/historical/batch', methods=['GET'])
def get_orders():
    """Get historical orders"""
    try:
        product_id = request.args.get('product_id')
        order_status = request.args.get('order_status', 'OPEN')

        cache_key = f"orders:{product_id}:{order_status}"
        cached = get_cached_response(cache_key, ttl=5)
        if cached:
            return cached

        response = get_client().list_orders(
            product_id=product_id,
            order_status=[order_status]
        )
        result = jsonify(serialize_object(response))
        set_cached_response(cache_key, result)
        return result
    except Exception as e:
        print(f"Error getting orders: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/v3/brokerage/orders/historical/fills', methods=['GET'])
def get_fills():
    """Get historical fills"""
    try:
        product_id = request.args.get('product_id')
        limit = request.args.get('limit', 50)

        cache_key = f"fills:{product_id}:{limit}"
        cached = get_cached_response(cache_key, ttl=3)
        if cached:
            return cached

        # The SDK method is get_fills, not list_fills
        response = get_client().get_fills(product_id=product_id, limit=int(limit))
        result = jsonify(serialize_object(response))
        set_cached_response(cache_key, result)
        return result
    except Exception as e:
        print(f"Error getting fills: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/v3/brokerage/products/<product_id>/ticker', methods=['GET'])
def get_ticker(product_id):
    """Get current ticker/price for a product"""
    try:
        cache_key = f"ticker:{product_id}"
        cached = get_cached_response(cache_key, ttl=1)
        if cached:
            return cached

        response = get_client().get_product(product_id=product_id)
        result = jsonify(serialize_object(response))
        set_cached_response(cache_key, result)
        return result
    except Exception as e:
        print(f"Error getting ticker: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/v3/brokerage/accounts', methods=['GET'])
def get_accounts():
    """Get all accounts with balances"""
    try:
        cache_key = "accounts"
        cached = get_cached_response(cache_key, ttl=2)
        if cached:
            return cached

        response = get_client().get_accounts()
        result = jsonify(serialize_object(response))
        set_cached_response(cache_key, result)
        return result
    except Exception as e:
        print(f"Error getting accounts: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/v3/brokerage/accounts/<account_id>', methods=['GET'])
def get_account(account_id):
    """Get a specific account with balance details"""
    try:
        cache_key = f"account:{account_id}"
        cached = get_cached_response(cache_key, ttl=2)
        if cached:
            return cached

        response = get_client().get_account(account_id=account_id)
        result = jsonify(serialize_object(response))
        set_cached_response(cache_key, result)
        return result
    except Exception as e:
        print(f"Error getting account: {e}")
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    print("🚀 Coinbase Advanced Trade API Proxy (Python SDK)")
    print("✓ Using official coinbase-advanced-py SDK")
    print("✓ CORS enabled for all origins")
    print("✓ Running on http://localhost:3001")
    # Disable debug mode for production performance
    # Use threaded=True for better concurrency
    app.run(host='0.0.0.0', port=3001, debug=False, threaded=True)

