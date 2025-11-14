import { useState, useEffect, useCallback, useRef } from 'react';
import sessionStorage from '../utils/sessionStorage';
import pnlHistoryStorage from '../utils/pnlHistoryStorage';

/**
 * useSessionManager Hook
 * Manages persistent trading sessions with catch-up functionality
 *
 * Features:
 * - Persists session data to localStorage
 * - Restores session on page reload
 * - Catches up on missed fills when data is lost
 * - Only stops tracking when explicitly reset
 * - Supports position size detection from balance API
 */
export const useSessionManager = (fills, currentPrice, productId, positionSizeFromBalance = null) => {
  const [sessionActive, setSessionActive] = useState(false);
  const [sessionStartTime, setSessionStartTime] = useState(null);
  const [sessionStartPrice, setSessionStartPrice] = useState(null);
  const [sessionFills, setSessionFills] = useState([]);
  const [pnlPercent, setPnlPercent] = useState(0);
  const [entryPrice, setEntryPrice] = useState(null);
  const [totalQuantity, setTotalQuantity] = useState(0);
  const [sessionRestored, setSessionRestored] = useState(false);
  const [catchUpInProgress, setCatchUpInProgress] = useState(false);

  const lastProcessedFillCountRef = useRef(0);
  const currentPriceRef = useRef(currentPrice);

  /**
   * Keep currentPrice ref in sync
   */
  useEffect(() => {
    currentPriceRef.current = currentPrice;
  }, [currentPrice]);

  /**
   * Initialize session from localStorage on mount
   */
  useEffect(() => {
    const initializeSession = () => {
      const savedSession = sessionStorage.loadSession();
      
      if (savedSession && savedSession.productId === productId) {
        console.log('[SessionManager] Restoring session from storage');
        setSessionActive(savedSession.sessionActive);
        setSessionStartTime(savedSession.sessionStartTime);
        setSessionStartPrice(savedSession.sessionStartPrice);
        setSessionFills(savedSession.sessionFills || []);
        setPnlPercent(savedSession.pnlPercent || 0);
        setEntryPrice(savedSession.entryPrice || null);
        setTotalQuantity(savedSession.totalQuantity || 0);
        lastProcessedFillCountRef.current = savedSession.sessionFills?.length || 0;
        setSessionRestored(true);
      } else {
        setSessionRestored(true);
      }
    };

    initializeSession();
  }, [productId]);

  /**
   * Calculate PnL based on position size and current price
   * Can use either fills-based calculation or balance-based position size
   */
  const calculatePnL = useCallback((fillsList, currentPriceValue, positionSize = null) => {
    if (!currentPriceValue) {
      setPnlPercent(0);
      setEntryPrice(null);
      setTotalQuantity(0);
      return;
    }

    let totalCost = 0;
    let totalQty = positionSize !== null ? positionSize : 0;

    // If positionSize is provided (from balance API), use it directly
    // Otherwise calculate from fills
    if (positionSize === null) {
      if (!fillsList || fillsList.length === 0) {
        setPnlPercent(0);
        setEntryPrice(null);
        setTotalQuantity(0);
        return;
      }

      fillsList.forEach(fill => {
        const qty = parseFloat(fill.size || fill.quantity || 0);
        const price = parseFloat(fill.price || 0);

        if (fill.side === 'BUY') {
          totalCost += qty * price;
          totalQty += qty;
        } else if (fill.side === 'SELL') {
          totalCost -= qty * price;
          totalQty -= qty;
        }
      });

      console.log(`[SessionManager] Calculating PnL from ${fillsList.length} fills: totalQty=${totalQty}, totalCost=${totalCost}`);
    } else {
      // When using balance API, calculate average entry price from fills
      if (fillsList && fillsList.length > 0) {
        fillsList.forEach(fill => {
          const qty = parseFloat(fill.size || fill.quantity || 0);
          const price = parseFloat(fill.price || 0);

          if (fill.side === 'BUY') {
            totalCost += qty * price;
          } else if (fill.side === 'SELL') {
            totalCost -= qty * price;
          }
        });
      }
      console.log(`[SessionManager] Using balance API position size: ${totalQty}, totalCost=${totalCost}`);
    }

    if (totalQty === 0) {
      setPnlPercent(0);
      setEntryPrice(null);
      setTotalQuantity(0);
      return;
    }

    // Spot trading only: calculate weighted average BUY price
    // Sells are just closing out part of the position
    let entryPriceValue = null;
    if (fillsList && fillsList.length > 0) {
      let totalBuyCost = 0;
      let totalBuyQty = 0;

      fillsList.forEach(fill => {
        const qty = parseFloat(fill.size || fill.quantity || 0);
        const price = parseFloat(fill.price || 0);

        // Only track BUY fills for entry price (spot trading only)
        if (fill.side === 'BUY') {
          totalBuyCost += qty * price;
          totalBuyQty += qty;
        }
      });

      // Entry price is the weighted average of all buys
      if (totalBuyQty > 0) {
        entryPriceValue = totalBuyCost / totalBuyQty;
      }
    }

    if (!entryPriceValue) {
      setPnlPercent(0);
      setEntryPrice(null);
      setTotalQuantity(totalQty);
      return;
    }

    setEntryPrice(entryPriceValue);
    setTotalQuantity(totalQty);

    // PnL calculation for long position only (spot trading)
    const pnl = ((currentPriceValue - entryPriceValue) / entryPriceValue) * 100;

    console.log(`[SessionManager] Position: ${totalQty} @ $${entryPriceValue.toFixed(8)}, PnL: ${pnl.toFixed(2)}%`);
    setPnlPercent(pnl);
  }, []);

  /**
   * Catch up on missed fills since last session
   * Looks back through all available fills and includes those after session start
   */
  const catchUpOnMissedFills = useCallback((allFills) => {
    if (!sessionActive || !sessionStartTime || !allFills || allFills.length === 0) {
      return;
    }

    setCatchUpInProgress(true);
    console.log('[SessionManager] Catching up on missed fills...');

    // Find all fills after session start time
    const missedFills = allFills.filter(fill => {
      const fillTime = new Date(fill.trade_time || fill.created_at).getTime();
      return fillTime >= sessionStartTime;
    });

    if (missedFills.length > lastProcessedFillCountRef.current) {
      console.log(
        `[SessionManager] Found ${missedFills.length - lastProcessedFillCountRef.current} new fills`
      );
      setSessionFills(missedFills);
      lastProcessedFillCountRef.current = missedFills.length;
      calculatePnL(missedFills, currentPrice);
    }

    setCatchUpInProgress(false);
  }, [sessionActive, sessionStartTime, currentPrice, calculatePnL]);

  /**
   * Update PnL when current price, fills, or balance position size change
   */
  useEffect(() => {
    if (sessionActive) {
      if (positionSizeFromBalance !== null) {
        // Use balance API position size
        calculatePnL(sessionFills, currentPrice, positionSizeFromBalance);
      } else if (sessionFills.length > 0) {
        // Fall back to fills-based calculation
        calculatePnL(sessionFills, currentPrice);
      }
    }
  }, [currentPrice, sessionFills, sessionActive, calculatePnL, positionSizeFromBalance]);

  /**
   * Catch up on missed fills when fills prop changes
   */
  useEffect(() => {
    if (sessionActive && fills && fills.length > 0) {
      catchUpOnMissedFills(fills);
    }
  }, [fills, sessionActive, catchUpOnMissedFills]);

  /**
   * Persist session to localStorage whenever it changes
   * Uses a debounce to avoid excessive writes while still being responsive
   */
  useEffect(() => {
    if (!sessionRestored || !sessionActive) {
      return;
    }

    // Save immediately on first change
    sessionStorage.saveSession({
      sessionActive,
      sessionStartTime,
      sessionStartPrice,
      sessionFills,
      pnlPercent,
      entryPrice,
      totalQuantity,
      productId,
    });

    // Also set up a periodic save every 2 seconds while session is active
    const saveInterval = setInterval(() => {
      sessionStorage.saveSession({
        sessionActive,
        sessionStartTime,
        sessionStartPrice,
        sessionFills,
        pnlPercent,
        entryPrice,
        totalQuantity,
        productId,
      });
    }, 2000);

    return () => clearInterval(saveInterval);
  }, [sessionActive, sessionStartTime, sessionStartPrice, sessionFills, pnlPercent, entryPrice, totalQuantity, productId, sessionRestored]);

  /**
   * Start a new session
   */
  const handleStartSession = useCallback(() => {
    const now = Date.now();
    const newSessionData = {
      sessionActive: true,
      sessionStartTime: now,
      sessionStartPrice: currentPrice,
      sessionFills: [],
      pnlPercent: 0,
      entryPrice: null,
      totalQuantity: 0,
      productId,
    };

    // Save to localStorage IMMEDIATELY (synchronously) before state updates
    sessionStorage.saveSession(newSessionData);

    // Then update state
    setSessionActive(true);
    setSessionStartTime(now);
    setSessionStartPrice(currentPrice);
    setSessionFills([]);
    setPnlPercent(0);
    setEntryPrice(null);
    setTotalQuantity(0);
    lastProcessedFillCountRef.current = 0;
    console.log('[SessionManager] Session started and saved');
  }, [currentPrice, productId]);

  /**
   * Stop session (keeps data, only stops tracking)
   */
  const handleStopSession = useCallback(() => {
    // Calculate absolute PnL using ref to avoid dependency issues
    let pnlAbsolute = 0;
    if (totalQuantity !== 0 && entryPrice) {
      pnlAbsolute = totalQuantity * (currentPriceRef.current - entryPrice);
    }

    // Save to history
    pnlHistoryStorage.saveSessionToHistory({
      productId,
      sessionStartTime,
      sessionStartPrice,
      sessionFills,
      pnlPercent,
      entryPrice,
      totalQuantity,
      currentPrice: currentPriceRef.current,
      pnlAbsolute,
    });

    // Save stopped state immediately
    sessionStorage.saveSession({
      sessionActive: false,
      sessionStartTime,
      sessionStartPrice,
      sessionFills,
      pnlPercent,
      entryPrice,
      totalQuantity,
      productId,
    });

    setSessionActive(false);
    console.log('[SessionManager] Session stopped and saved to history');
  }, [sessionStartTime, sessionStartPrice, sessionFills, pnlPercent, entryPrice, totalQuantity, productId]);

  /**
   * Reset session completely (clears all data)
   */
  const handleResetSession = useCallback(() => {
    // Clear from storage immediately
    sessionStorage.clearSession();

    setSessionActive(false);
    setSessionStartTime(null);
    setSessionStartPrice(null);
    setSessionFills([]);
    setPnlPercent(0);
    setEntryPrice(null);
    setTotalQuantity(0);
    lastProcessedFillCountRef.current = 0;
    console.log('[SessionManager] Session reset and cleared');
  }, []);

  return {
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
  };
};

export default useSessionManager;

