# API Credentials Setup Guide

## Overview

The application now securely handles API credentials with a first-time sign-in flow. All hardcoded credentials have been removed.

## How It Works

### First Boot
1. When you start the app, if no credentials are stored, a **Credentials Modal** appears
2. Enter your Coinbase API credentials:
   - **Key Name**: Your organization ID (e.g., `organizations/xxx/apiKeys/xxx`)
   - **Key ID**: Your API key ID
   - **Private Key**: Your EC private key (full PEM format)
3. Click **Save Credentials**

### Credential Storage
- Credentials are stored in **browser localStorage** under the key `cbview_api_credentials`
- They persist across browser sessions
- Only stored locally - never sent to external servers
- You can clear them by clicking **Logout**

### Backend Communication
- When credentials are saved, they're sent to the backend server (`/auth/set-credentials`)
- The backend stores them in memory for the current session
- All API requests use these credentials to authenticate with Coinbase

## Files Changed

### New Files
- `src/utils/credentialsStorage.js` - Handles localStorage operations
- `src/components/CredentialsModal.jsx` - Sign-in UI component

### Modified Files
- `src/App.jsx` - Added credential loading and login flow
- `src/api/coinbaseApi.js` - Sends credentials to backend on first request
- `server.js` - Added `/auth/set-credentials` endpoint
- `python-server.py` - Added `/auth/set-credentials` endpoint

## Usage

### Getting Your Credentials

1. Go to [Coinbase Settings → API](https://www.coinbase.com/settings/api)
2. Create a new API key
3. Copy the **Organization ID** (Key Name)
4. Copy the **Key ID**
5. Download/copy the **Private Key** (EC format)

### Logging Out

Click the **Logout** button in the top-right corner to:
- Clear stored credentials
- Reset the app state
- Show the login modal again

## Security Notes

⚠️ **Important**:
- Credentials are stored in browser localStorage (not encrypted)
- This is suitable for development/testing
- For production, consider:
  - Using a secure backend to store credentials
  - Implementing OAuth2 or similar authentication
  - Using environment variables on the server
  - Never storing private keys in the browser

## Troubleshooting

**"Credentials not set" error**
- Make sure you've entered credentials in the modal
- Check that the private key format is correct (should start with `-----BEGIN EC PRIVATE KEY-----`)

**"Failed to connect" error**
- Verify your credentials are correct
- Check that the backend server is running
- Ensure your API key has the necessary permissions

**Lost credentials**
- Clear browser cache/localStorage
- You'll need to re-enter them on next boot

