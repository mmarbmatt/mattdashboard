import { useState, useEffect, useCallback, useRef } from 'react';
import sessionStorage from '../utils/sessionStorage';

/**
 * useSessionManager Hook
 * Manages persistent trading sessions with catch-up functionality
 * 
 * Features:
 * - Persists session data to localStorage
 * - Restores session on page reload
 * - Catches up on missed fills when data is lost
 * - Only stops tracking when explicitly reset
 */
export const useSessionManager = (fills, currentPrice, productId) => {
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
   * Calculate PnL based on fills and current price
   */
  const calculatePnL = useCallback((fillsList, currentPriceValue) => {
    if (!fillsList || fillsList.length === 0 || !currentPriceValue) {
      setPnlPercent(0);
      setEntryPrice(null);
      setTotalQuantity(0);
      return;
    }

    let totalCost = 0;
    let totalQty = 0;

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

    if (totalQty === 0) {
      setPnlPercent(0);
      setEntryPrice(null);
      setTotalQuantity(0);
      return;
    }

    const avgEntryPrice = Math.abs(totalCost) / Math.abs(totalQty);
    setEntryPrice(avgEntryPrice);
    setTotalQuantity(totalQty);

    let pnl = 0;
    if (totalQty > 0) {
      pnl = ((currentPriceValue - avgEntryPrice) / avgEntryPrice) * 100;
    } else if (totalQty < 0) {
      pnl = ((avgEntryPrice - currentPriceValue) / avgEntryPrice) * 100;
    }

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
   * Update PnL when current price or fills change
   */
  useEffect(() => {
    if (sessionActive && sessionFills.length > 0) {
      calculatePnL(sessionFills, currentPrice);
    }
  }, [currentPrice, sessionFills, sessionActive, calculatePnL]);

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
    console.log('[SessionManager] Session stopped and saved');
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

