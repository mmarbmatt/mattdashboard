import { useMemo } from 'react';
import useSessionManager from '../hooks/useSessionManager';

const PnLTracker = ({ currentPrice, fills, productId, accounts }) => {
  // Extract position size from balance API
  const positionSizeFromBalance = useMemo(() => {
    if (!accounts || accounts.length === 0 || !productId) {
      return null;
    }

    // Extract the base currency from productId (e.g., "BTC" from "BTC-USD")
    const baseCurrency = productId.split('-')[0];

    // Find the account for this currency
    const account = accounts.find(acc => {
      const currency = acc.currency || '';
      return currency.toUpperCase() === baseCurrency.toUpperCase();
    });

    if (account) {
      const balance = parseFloat(account.available_balance?.value || account.balance?.value || 0);
      console.log(`[PnLTracker] Position size from balance API for ${baseCurrency}: ${balance}`);
      return balance;
    }

    return null;
  }, [accounts, productId]);

  const {
    sessionActive,
    sessionStartTime,
    sessionStartPrice,
    sessionFills,
    pnlPercent,
    entryPrice,
    totalQuantity,
    catchUpInProgress,
    handleStartSession,
    handleStopSession,
    handleResetSession,
  } = useSessionManager(fills, currentPrice, productId, positionSizeFromBalance);

  const pnlColor = pnlPercent > 0 ? 'text-green-400' : pnlPercent < 0 ? 'text-red-400' : 'text-gray-400';
  const bgColor = pnlPercent > 0 ? 'bg-green-900/20' : pnlPercent < 0 ? 'bg-red-900/20' : 'bg-gray-900/20';

  return (
    <div className={`${bgColor} p-6 rounded-lg mb-6 border ${pnlPercent > 0 ? 'border-green-700' : pnlPercent < 0 ? 'border-red-700' : 'border-gray-700'}`}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold">Market Making Session</h2>
        <div className="flex gap-2">
          {!sessionActive ? (
            <button
              onClick={handleStartSession}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded font-semibold transition-colors"
            >
              Start Session
            </button>
          ) : (
            <button
              onClick={handleStopSession}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded font-semibold transition-colors"
            >
              Stop Session
            </button>
          )}
          {(sessionActive || pnlPercent !== 0) && (
            <button
              onClick={handleResetSession}
              className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded font-semibold transition-colors"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* PnL % Display */}
        <div className="bg-gray-800 p-4 rounded border border-gray-700">
          <p className="text-gray-400 text-sm mb-1">PnL %</p>
          <p className={`text-3xl font-bold ${pnlColor}`}>
            {pnlPercent.toFixed(2)}%
          </p>
        </div>

        {/* Entry Price */}
        <div className="bg-gray-800 p-4 rounded border border-gray-700">
          <p className="text-gray-400 text-sm mb-1">Entry Price</p>
          <p className="text-2xl font-bold text-blue-400">
            {entryPrice ? `$${entryPrice.toFixed(2)}` : '-'}
          </p>
        </div>

        {/* Current Price */}
        <div className="bg-gray-800 p-4 rounded border border-gray-700">
          <p className="text-gray-400 text-sm mb-1">Current Price</p>
          <p className="text-2xl font-bold text-white">
            {currentPrice ? `$${currentPrice.toFixed(2)}` : '-'}
          </p>
        </div>

        {/* Position Size */}
        <div className="bg-gray-800 p-4 rounded border border-gray-700">
          <p className="text-gray-400 text-sm mb-1">Position Size</p>
          <p className="text-2xl font-bold text-yellow-400">
            {totalQuantity.toFixed(4)}
          </p>
        </div>
      </div>

      {/* Session Info */}
      <div className="mt-4 text-sm text-gray-400">
        <p>
          Status: <span className={sessionActive ? 'text-green-400 font-semibold' : 'text-gray-500'}>
            {sessionActive ? 'ACTIVE' : 'INACTIVE'}
          </span>
          {catchUpInProgress && <span className="ml-2 text-yellow-400 animate-pulse">(Catching up...)</span>}
        </p>
        {sessionStartTime && (
          <p>
            Session Start: {new Date(sessionStartTime).toLocaleTimeString()}
          </p>
        )}
        {sessionStartPrice && (
          <p>
            Start Price: ${sessionStartPrice.toFixed(2)}
          </p>
        )}
        <p>
          Fills in Session: {sessionFills.length}
        </p>
        <p className="text-xs text-gray-500 mt-2">
          💾 Session data persists across reloads. Click Reset to clear.
        </p>
      </div>
    </div>
  );
};

export default PnLTracker;

