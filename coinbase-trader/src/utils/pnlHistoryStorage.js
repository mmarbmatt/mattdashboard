/**
 * PnL History Storage Utility
 * Manages persistent storage of historical PnL data across sessions and coins
 */

const PNL_HISTORY_KEY = 'cbview_pnl_history';

export const pnlHistoryStorage = {
  /**
   * Load all PnL history
   */
  loadHistory: () => {
    try {
      const data = localStorage.getItem(PNL_HISTORY_KEY);
      if (data) {
        return JSON.parse(data);
      }
      return { sessions: [], coins: {} };
    } catch (error) {
      console.error('[PnLHistoryStorage] Error loading history:', error);
      return { sessions: [], coins: {} };
    }
  },

  /**
   * Save a completed session to history
   */
  saveSessionToHistory: (sessionData) => {
    try {
      const history = pnlHistoryStorage.loadHistory();
      const sessionRecord = {
        id: `session_${Date.now()}`,
        productId: sessionData.productId,
        startTime: sessionData.sessionStartTime,
        endTime: Date.now(),
        startPrice: sessionData.sessionStartPrice,
        endPrice: sessionData.currentPrice,
        pnlPercent: sessionData.pnlPercent,
        pnlAbsolute: sessionData.pnlAbsolute,
        fills: sessionData.sessionFills,
        totalQuantity: sessionData.totalQuantity,
        entryPrice: sessionData.entryPrice,
      };

      history.sessions.push(sessionRecord);

      // Update coin-specific stats
      if (!history.coins[sessionData.productId]) {
        history.coins[sessionData.productId] = {
          totalSessions: 0,
          totalPnL: 0,
          totalPnLPercent: 0,
          winCount: 0,
          lossCount: 0,
          sessions: [],
        };
      }

      history.coins[sessionData.productId].totalSessions += 1;
      history.coins[sessionData.productId].totalPnL += sessionData.pnlAbsolute;
      history.coins[sessionData.productId].winCount += sessionData.pnlAbsolute > 0 ? 1 : 0;
      history.coins[sessionData.productId].lossCount += sessionData.pnlAbsolute < 0 ? 1 : 0;
      history.coins[sessionData.productId].sessions.push(sessionRecord.id);

      localStorage.setItem(PNL_HISTORY_KEY, JSON.stringify(history));
      console.log('[PnLHistoryStorage] Session saved to history');
      return true;
    } catch (error) {
      console.error('[PnLHistoryStorage] Error saving session:', error);
      return false;
    }
  },

  /**
   * Get universal PnL stats
   */
  getUniversalStats: () => {
    try {
      const history = pnlHistoryStorage.loadHistory();
      const sessions = history.sessions || [];

      if (sessions.length === 0) {
        return {
          totalSessions: 0,
          totalPnL: 0,
          winCount: 0,
          lossCount: 0,
          winRate: 0,
          avgPnL: 0,
          bestTrade: 0,
          worstTrade: 0,
        };
      }

      const totalPnL = sessions.reduce((sum, s) => sum + (s.pnlAbsolute || 0), 0);
      const winCount = sessions.filter(s => (s.pnlAbsolute || 0) > 0).length;
      const lossCount = sessions.filter(s => (s.pnlAbsolute || 0) < 0).length;
      const pnlValues = sessions.map(s => s.pnlAbsolute || 0);
      const bestTrade = pnlValues.length > 0 ? Math.max(...pnlValues) : 0;
      const worstTrade = pnlValues.length > 0 ? Math.min(...pnlValues) : 0;

      return {
        totalSessions: sessions.length,
        totalPnL,
        winCount,
        lossCount,
        winRate: sessions.length > 0 ? (winCount / sessions.length) * 100 : 0,
        avgPnL: sessions.length > 0 ? totalPnL / sessions.length : 0,
        bestTrade,
        worstTrade,
      };
    } catch (error) {
      console.error('[PnLHistoryStorage] Error getting stats:', error);
      return {
        totalSessions: 0,
        totalPnL: 0,
        winCount: 0,
        lossCount: 0,
        winRate: 0,
        avgPnL: 0,
        bestTrade: 0,
        worstTrade: 0,
      };
    }
  },

  /**
   * Clear all history
   */
  clearHistory: () => {
    try {
      localStorage.removeItem(PNL_HISTORY_KEY);
      console.log('[PnLHistoryStorage] History cleared');
      return true;
    } catch (error) {
      console.error('[PnLHistoryStorage] Error clearing history:', error);
      return false;
    }
  },

  /**
   * Export history to JSON file
   */
  exportHistory: () => {
    try {
      const history = pnlHistoryStorage.loadHistory();
      const exportData = {
        version: '1.0',
        exportDate: new Date().toISOString(),
        data: history,
      };

      const jsonString = JSON.stringify(exportData, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = url;
      link.download = `pnl-sessions-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      console.log('[PnLHistoryStorage] History exported successfully');
      return true;
    } catch (error) {
      console.error('[PnLHistoryStorage] Error exporting history:', error);
      return false;
    }
  },

  /**
   * Import history from JSON file
   * @param {File} file - The JSON file to import
   * @param {boolean} merge - If true, merge with existing data; if false, replace
   */
  importHistory: (file, merge = false) => {
    return new Promise((resolve, reject) => {
      try {
        const reader = new FileReader();

        reader.onload = (e) => {
          try {
            const importData = JSON.parse(e.target.result);

            // Validate import data structure
            if (!importData.data || !importData.data.sessions || !importData.data.coins) {
              throw new Error('Invalid import file format');
            }

            let finalHistory;

            if (merge) {
              // Merge with existing data
              const existingHistory = pnlHistoryStorage.loadHistory();

              // Merge sessions (avoid duplicates by ID)
              const existingSessionIds = new Set(existingHistory.sessions.map(s => s.id));
              const newSessions = importData.data.sessions.filter(s => !existingSessionIds.has(s.id));

              finalHistory = {
                sessions: [...existingHistory.sessions, ...newSessions],
                coins: { ...existingHistory.coins },
              };

              // Merge coin stats
              Object.entries(importData.data.coins).forEach(([coin, stats]) => {
                if (finalHistory.coins[coin]) {
                  // Merge existing coin stats
                  finalHistory.coins[coin].totalSessions += stats.totalSessions;
                  finalHistory.coins[coin].totalPnL += stats.totalPnL;
                  finalHistory.coins[coin].winCount += stats.winCount;
                  finalHistory.coins[coin].lossCount += stats.lossCount;
                  finalHistory.coins[coin].sessions = [
                    ...finalHistory.coins[coin].sessions,
                    ...stats.sessions.filter(id => !existingSessionIds.has(id))
                  ];
                } else {
                  // Add new coin
                  finalHistory.coins[coin] = stats;
                }
              });
            } else {
              // Replace existing data
              finalHistory = importData.data;
            }

            // Save to localStorage
            localStorage.setItem(PNL_HISTORY_KEY, JSON.stringify(finalHistory));
            console.log('[PnLHistoryStorage] History imported successfully', {
              sessions: finalHistory.sessions.length,
              coins: Object.keys(finalHistory.coins).length,
              merged: merge,
            });

            resolve({
              success: true,
              sessionsImported: finalHistory.sessions.length,
              coinsImported: Object.keys(finalHistory.coins).length,
            });
          } catch (error) {
            console.error('[PnLHistoryStorage] Error parsing import file:', error);
            reject(error);
          }
        };

        reader.onerror = () => {
          reject(new Error('Failed to read file'));
        };

        reader.readAsText(file);
      } catch (error) {
        console.error('[PnLHistoryStorage] Error importing history:', error);
        reject(error);
      }
    });
  },
};

export default pnlHistoryStorage;

