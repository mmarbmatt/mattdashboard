/**
 * Session Storage Utility
 * Handles persistent storage of trading session data to localStorage
 */

const SESSION_STORAGE_KEY = 'cbview_trading_session';

export const sessionStorage = {
  /**
   * Save session data to localStorage
   */
  saveSession: (sessionData) => {
    try {
      const data = {
        ...sessionData,
        lastSaved: Date.now(),
      };
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(data));
      console.log('[SessionStorage] Session saved:', data);
    } catch (error) {
      console.error('[SessionStorage] Error saving session:', error);
    }
  },

  /**
   * Load session data from localStorage
   */
  loadSession: () => {
    try {
      const data = localStorage.getItem(SESSION_STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        console.log('[SessionStorage] Session loaded:', parsed);
        return parsed;
      }
      return null;
    } catch (error) {
      console.error('[SessionStorage] Error loading session:', error);
      return null;
    }
  },

  /**
   * Clear session data from localStorage
   */
  clearSession: () => {
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      console.log('[SessionStorage] Session cleared');
    } catch (error) {
      console.error('[SessionStorage] Error clearing session:', error);
    }
  },

  /**
   * Check if a session exists
   */
  hasSession: () => {
    try {
      return localStorage.getItem(SESSION_STORAGE_KEY) !== null;
    } catch (error) {
      console.error('[SessionStorage] Error checking session:', error);
      return false;
    }
  },
};

export default sessionStorage;

