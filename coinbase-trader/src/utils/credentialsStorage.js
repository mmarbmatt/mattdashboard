/**
 * Credentials Storage Utility
 * Handles secure storage and retrieval of Coinbase API credentials
 */

const CREDENTIALS_STORAGE_KEY = 'cbview_api_credentials';

export const credentialsStorage = {
  /**
   * Save credentials to localStorage
   */
  saveCredentials: (credentials) => {
    try {
      const data = {
        keyName: credentials.keyName,
        keyId: credentials.keyId,
        privateKey: credentials.privateKey,
        savedAt: Date.now(),
      };
      localStorage.setItem(CREDENTIALS_STORAGE_KEY, JSON.stringify(data));
      console.log('[CredentialsStorage] Credentials saved');
      return true;
    } catch (error) {
      console.error('[CredentialsStorage] Error saving credentials:', error);
      return false;
    }
  },

  /**
   * Load credentials from localStorage
   */
  loadCredentials: () => {
    try {
      const data = localStorage.getItem(CREDENTIALS_STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        console.log('[CredentialsStorage] Credentials loaded');
        return parsed;
      }
      return null;
    } catch (error) {
      console.error('[CredentialsStorage] Error loading credentials:', error);
      return null;
    }
  },

  /**
   * Clear credentials from localStorage
   */
  clearCredentials: () => {
    try {
      localStorage.removeItem(CREDENTIALS_STORAGE_KEY);
      console.log('[CredentialsStorage] Credentials cleared');
      return true;
    } catch (error) {
      console.error('[CredentialsStorage] Error clearing credentials:', error);
      return false;
    }
  },

  /**
   * Check if credentials exist
   */
  hasCredentials: () => {
    try {
      return localStorage.getItem(CREDENTIALS_STORAGE_KEY) !== null;
    } catch (error) {
      console.error('[CredentialsStorage] Error checking credentials:', error);
      return false;
    }
  },

  /**
   * Validate credentials format
   */
  validateCredentials: (credentials) => {
    if (!credentials) return false;
    if (!credentials.keyName || typeof credentials.keyName !== 'string') return false;
    if (!credentials.keyId || typeof credentials.keyId !== 'string') return false;
    if (!credentials.privateKey || typeof credentials.privateKey !== 'string') return false;
    if (!credentials.privateKey.includes('BEGIN EC PRIVATE KEY')) return false;
    return true;
  },
};

export default credentialsStorage;

