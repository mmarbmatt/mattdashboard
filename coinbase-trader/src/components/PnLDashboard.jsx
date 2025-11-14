import { useState, useEffect, useRef } from 'react';
import pnlHistoryStorage from '../utils/pnlHistoryStorage';

const PnLDashboard = ({ isVisible = true }) => {
  const [universalStats, setUniversalStats] = useState(null);
  const [history, setHistory] = useState(null);
  const [expandedCoin, setExpandedCoin] = useState(null);
  const [showSessionHistory, setShowSessionHistory] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const updateStats = () => {
      try {
        const stats = pnlHistoryStorage.getUniversalStats();
        const hist = pnlHistoryStorage.loadHistory();
        setUniversalStats(stats || {
          totalSessions: 0,
          totalPnL: 0,
          winCount: 0,
          lossCount: 0,
          winRate: 0,
          avgPnL: 0,
          bestTrade: 0,
          worstTrade: 0,
        });
        setHistory(hist || { sessions: [], coins: {} });
      } catch (error) {
        console.error('[PnLDashboard] Error updating stats:', error);
        setUniversalStats({
          totalSessions: 0,
          totalPnL: 0,
          winCount: 0,
          lossCount: 0,
          winRate: 0,
          avgPnL: 0,
          bestTrade: 0,
          worstTrade: 0,
        });
        setHistory({ sessions: [], coins: {} });
      }
    };

    updateStats();
    const interval = setInterval(updateStats, 2000);
    return () => clearInterval(interval);
  }, []);

  if (!isVisible) {
    return null;
  }

  // Show loading state while data is being fetched
  if (!universalStats || !history) {
    return (
      <div className="bg-gray-900/10 p-6 rounded-lg border border-gray-700 mt-6">
        <h3 className="text-xl font-bold text-white">📊 Universal PnL Dashboard</h3>
        <p className="text-gray-400 text-sm mt-2">Loading...</p>
      </div>
    );
  }

  const totalPnL = universalStats.totalPnL;
  const pnlColor = totalPnL > 0 ? 'text-green-400' : totalPnL < 0 ? 'text-red-400' : 'text-gray-400';
  const bgColor = totalPnL > 0 ? 'bg-green-900/10' : totalPnL < 0 ? 'bg-red-900/10' : 'bg-gray-900/10';

  const handleClearHistory = () => {
    if (window.confirm('Are you sure you want to clear all PnL history? This cannot be undone.')) {
      pnlHistoryStorage.clearHistory();
      setUniversalStats(pnlHistoryStorage.getUniversalStats());
      setHistory(pnlHistoryStorage.loadHistory());
    }
  };

  const handleExport = () => {
    const success = pnlHistoryStorage.exportHistory();
    if (success) {
      alert('PnL history exported successfully!');
    } else {
      alert('Failed to export PnL history. Please try again.');
    }
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const mergeOption = window.confirm(
      'Do you want to MERGE with existing data?\n\n' +
      'Click OK to merge (keep existing + add new)\n' +
      'Click Cancel to replace (delete existing)'
    );

    try {
      const result = await pnlHistoryStorage.importHistory(file, mergeOption);
      if (result.success) {
        // Refresh the dashboard
        setUniversalStats(pnlHistoryStorage.getUniversalStats());
        setHistory(pnlHistoryStorage.loadHistory());
        alert(
          `Import successful!\n\n` +
          `Sessions: ${result.sessionsImported}\n` +
          `Coins: ${result.coinsImported}\n` +
          `Mode: ${mergeOption ? 'Merged' : 'Replaced'}`
        );
      }
    } catch (error) {
      alert(`Import failed: ${error.message}`);
    }

    // Reset file input
    event.target.value = '';
  };

  return (
    <div className={`${bgColor} p-6 rounded-lg border ${totalPnL > 0 ? 'border-green-700/50' : totalPnL < 0 ? 'border-red-700/50' : 'border-gray-700'} mt-6`}>
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-xl font-bold text-white">📊 Universal PnL Dashboard</h3>
        <div className="flex gap-2">
          <button
            onClick={handleExport}
            className="px-3 py-1 text-xs bg-blue-700 hover:bg-blue-600 text-white rounded transition-colors"
            title="Export PnL history to JSON file"
          >
            📥 Export
          </button>
          <button
            onClick={handleImportClick}
            className="px-3 py-1 text-xs bg-green-700 hover:bg-green-600 text-white rounded transition-colors"
            title="Import PnL history from JSON file"
          >
            📤 Import
          </button>
          <button
            onClick={handleClearHistory}
            className="px-3 py-1 text-xs bg-gray-700 hover:bg-gray-600 text-gray-300 rounded transition-colors"
            title="Clear all PnL history"
          >
            Clear History
          </button>
        </div>
      </div>

      {/* Hidden file input for import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={handleImportFile}
        className="hidden"
      />

      {/* Universal Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <div className="bg-gray-800/50 p-3 rounded border border-gray-700">
          <p className="text-gray-400 text-xs mb-1">Total PnL</p>
          <p className={`text-2xl font-bold ${pnlColor}`}>${totalPnL.toFixed(2)}</p>
        </div>
        <div className="bg-gray-800/50 p-3 rounded border border-gray-700">
          <p className="text-gray-400 text-xs mb-1">Sessions</p>
          <p className="text-2xl font-bold text-blue-400">{universalStats.totalSessions}</p>
        </div>
        <div className="bg-gray-800/50 p-3 rounded border border-gray-700">
          <p className="text-gray-400 text-xs mb-1">Win Rate</p>
          <p className="text-2xl font-bold text-purple-400">{universalStats.winRate.toFixed(1)}%</p>
        </div>
        <div className="bg-gray-800/50 p-3 rounded border border-gray-700">
          <p className="text-gray-400 text-xs mb-1">Avg PnL</p>
          <p className={`text-2xl font-bold ${universalStats.avgPnL > 0 ? 'text-green-400' : 'text-red-400'}`}>
            ${universalStats.avgPnL.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Best/Worst Trades */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="bg-green-900/20 p-3 rounded border border-green-700/50">
          <p className="text-gray-400 text-xs mb-1">Best Trade</p>
          <p className="text-xl font-bold text-green-400">${universalStats.bestTrade.toFixed(2)}</p>
        </div>
        <div className="bg-red-900/20 p-3 rounded border border-red-700/50">
          <p className="text-gray-400 text-xs mb-1">Worst Trade</p>
          <p className="text-xl font-bold text-red-400">${universalStats.worstTrade.toFixed(2)}</p>
        </div>
      </div>

      {/* Win/Loss Stats */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="bg-green-900/20 p-3 rounded border border-green-700/50">
          <p className="text-gray-400 text-xs mb-1">Wins</p>
          <p className="text-xl font-bold text-green-400">{universalStats.winCount}</p>
        </div>
        <div className="bg-red-900/20 p-3 rounded border border-red-700/50">
          <p className="text-gray-400 text-xs mb-1">Losses</p>
          <p className="text-xl font-bold text-red-400">{universalStats.lossCount}</p>
        </div>
      </div>

      {/* Per-Coin Breakdown */}
      {Object.keys(history.coins).length > 0 && (
        <div className="mt-6 border-t border-gray-700 pt-4">
          <h4 className="text-lg font-semibold mb-3 text-white">💰 Per-Coin Breakdown</h4>
          <div className="space-y-2">
            {Object.entries(history.coins).map(([coin, stats]) => (
              <div key={coin} className="bg-gray-800/30 p-3 rounded border border-gray-700 cursor-pointer hover:bg-gray-800/50 transition-colors"
                onClick={() => setExpandedCoin(expandedCoin === coin ? null : coin)}>
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-white">{coin}</span>
                  <div className="flex gap-4 text-sm">
                    <span className={stats.totalPnL > 0 ? 'text-green-400' : 'text-red-400'}>
                      ${stats.totalPnL.toFixed(2)}
                    </span>
                    <span className="text-gray-400">{stats.totalSessions} sessions</span>
                    <span className="text-purple-400">{((stats.winCount / stats.totalSessions) * 100).toFixed(0)}% WR</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Session History Toggle */}
      {history.sessions && history.sessions.length > 0 && (
        <div className="mt-6 border-t border-gray-700 pt-4">
          <button
            onClick={() => setShowSessionHistory(!showSessionHistory)}
            className="text-lg font-semibold text-white hover:text-blue-400 transition-colors"
          >
            📋 Session History ({history.sessions.length}) {showSessionHistory ? '▼' : '▶'}
          </button>

          {showSessionHistory && (
            <div className="mt-3 space-y-2 max-h-64 overflow-y-auto">
              {[...history.sessions].reverse().map((session, idx) => (
                <div key={session.id} className="bg-gray-800/30 p-2 rounded border border-gray-700 text-xs">
                  <div className="flex justify-between">
                    <span className="text-gray-400">#{history.sessions.length - idx}</span>
                    <span className="text-gray-400">{session.productId}</span>
                    <span className={session.pnlAbsolute > 0 ? 'text-green-400' : 'text-red-400'}>
                      ${session.pnlAbsolute.toFixed(2)}
                    </span>
                    <span className="text-gray-500">{new Date(session.startTime).toLocaleTimeString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PnLDashboard;

