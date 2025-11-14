import React, { useState, useEffect, useRef, memo, useMemo, useCallback } from 'react';
import {
  ComposedChart,
  Bar,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
  ReferenceDot,
  Scatter,
  Brush,
} from 'recharts';
import html2canvas from 'html2canvas';

const CandlestickChart = ({ data, openOrders, fills, productId, onClearChart, sessionData, currentPrice }) => {
  const [chartData, setChartData] = useState([]);
  const [yDomain, setYDomain] = useState([0, 100]);
  const [zoomDomain, setZoomDomain] = useState({ startIndex: 0, endIndex: 1800 });
  const [brushKey, setBrushKey] = useState(0); // Key to force Brush reset only when needed
  const [isManualZoom, setIsManualZoom] = useState(false); // Track if user manually adjusted zoom
  const prevDataLengthRef = useRef(0);
  const prevProductIdRef = useRef(productId);
  const productChangeResetRef = useRef(false); // Track if we need to reset after product change

  // Dynamic price formatter based on price magnitude - full Coinbase precision
  const formatPrice = useCallback((price) => {
    if (price == null || isNaN(price)) return 'N/A';
    const absPrice = Math.abs(price);

    if (absPrice >= 1000) {
      return price.toFixed(2); // $1000+ -> 2 decimals
    } else if (absPrice >= 1) {
      return price.toFixed(4); // $1-$999 -> 4 decimals
    } else if (absPrice >= 0.01) {
      return price.toFixed(6); // $0.01-$0.99 -> 6 decimals
    } else if (absPrice >= 0.0001) {
      return price.toFixed(8); // $0.0001-$0.0099 -> 8 decimals
    } else {
      return price.toFixed(10); // < $0.0001 -> 10 decimals
    }
  }, []);

  // Clear chart data immediately when product changes
  useEffect(() => {
    const productChanged = prevProductIdRef.current !== productId;
    if (productChanged) {
      console.log('Product changed - clearing chart data immediately');
      setChartData([]);
      prevDataLengthRef.current = 0;
      prevProductIdRef.current = productId; // Update immediately to prevent race conditions
      setIsManualZoom(false); // Reset manual zoom flag
    }
  }, [productId]);

  useEffect(() => {
    if (!data || data.length === 0) {
      setChartData([]);
      return;
    }

    // Transform price data for recharts
    // Data can be either candles or real-time price points
    const transformed = data.map((point, idx) => {
      // Handle both candle data and real-time price data
      if (point.timestamp && point.price) {
        // Real-time price point
        return {
          time: point.time || new Date(point.timestamp * 1000).toLocaleTimeString(),
          timestamp: point.timestamp,
          price: point.price,
          volume: point.volume || 0,
        };
      } else {
        // Legacy candle data (if any)
        return {
          time: new Date(parseInt(point.start) * 1000).toLocaleTimeString(),
          timestamp: parseInt(point.start),
          price: parseFloat(point.close),
          volume: parseFloat(point.volume),
        };
      }
    });

    console.log(`Chart data updated: ${transformed.length} points, prev: ${prevDataLengthRef.current}`);

    // Reset zoom ONLY if initial load (product change is handled in separate useEffect)
    const isInitialLoad = prevDataLengthRef.current === 0 && transformed.length > 0;
    const dataLengthChanged = prevDataLengthRef.current !== transformed.length;

    if (isInitialLoad) {
      console.log('Resetting zoom - initial load');
      // Reset zoom to show most recent 600 points (10 minutes at 1-second intervals)
      const startIdx = Math.max(0, transformed.length - 600);
      console.log(`Setting zoom domain: ${startIdx} to ${transformed.length - 1} (total: ${transformed.length})`);
      setZoomDomain({ startIndex: startIdx, endIndex: transformed.length - 1 });
      setBrushKey(prev => prev + 1); // Force Brush to reset
    } else if (!isManualZoom && dataLengthChanged) {
      console.log('Auto-scrolling - new data arrived');
      // Only auto-scroll if user hasn't manually adjusted zoom AND new data arrived
      // Always keep zoom on most recent 600 points (10 minutes), sliding forward with new data
      const newEndIndex = transformed.length - 1;
      const newStartIndex = Math.max(0, newEndIndex - 599); // 600 points = indices 0-599, so subtract 599
      console.log(`Auto-scroll: New zoom domain: ${newStartIndex} to ${newEndIndex} (${newEndIndex - newStartIndex + 1} points, total: ${transformed.length})`);
      setZoomDomain({ startIndex: newStartIndex, endIndex: newEndIndex });
      setBrushKey(prev => prev + 1); // Update brush to reflect new domain
    } else {
      console.log(`No zoom update - isManualZoom: ${isManualZoom}, dataLengthChanged: ${dataLengthChanged}`);
    }

    // Always update the data length ref
    prevDataLengthRef.current = transformed.length;

    setChartData(transformed);
  }, [data, productId, isManualZoom]);

  // Separate effect for Y-axis domain calculation based on zoom
  useEffect(() => {
    if (chartData.length === 0) return;

    const visibleData = chartData.slice(zoomDomain.startIndex, zoomDomain.endIndex + 1);
    if (visibleData.length > 0) {
      // Get all prices from visible data (handle both price points and candles)
      let allPrices = visibleData.map(d => d.price || d.close).filter(p => p != null && p > 0);

      if (allPrices.length > 0) {
        // Remove outliers using IQR method to prevent bad data from skewing the chart
        const sorted = [...allPrices].sort((a, b) => a - b);
        const q1 = sorted[Math.floor(sorted.length * 0.25)];
        const q3 = sorted[Math.floor(sorted.length * 0.75)];
        const iqr = q3 - q1;
        const lowerBound = q1 - 3 * iqr; // 3x IQR for outlier detection
        const upperBound = q3 + 3 * iqr;

        // Filter out outliers
        const filteredPrices = allPrices.filter(p => p >= lowerBound && p <= upperBound);

        // If we filtered out too many points, use all prices (might be legitimate volatility)
        const pricesToUse = filteredPrices.length >= allPrices.length * 0.5 ? filteredPrices : allPrices;

        const minPrice = Math.min(...pricesToUse);
        const maxPrice = Math.max(...pricesToUse);

        console.log(`Y-axis: min=$${minPrice.toFixed(2)}, max=$${maxPrice.toFixed(2)}, filtered ${allPrices.length - pricesToUse.length} outliers`);

        // Calculate range with minimum threshold to prevent flat lines
        let range = maxPrice - minPrice;

        // If range is too small (flat line), use a percentage of the price
        if (range < 0.01) {
          range = maxPrice * 0.001; // 0.1% of price as minimum range
        }

        const padding = range * 0.1; // 10% padding for better visibility
        const newDomain = [minPrice - padding, maxPrice + padding];

        // Always update to keep zoom tight on visible price range
        setYDomain(newDomain);
      }
    }
  }, [chartData, zoomDomain]);

  // Calculate X-axis domain for fixed time window
  const xAxisDomain = useMemo(() => {
    if (chartData.length === 0) return [0, 60]; // Default 60 second window

    const visibleData = chartData.slice(zoomDomain.startIndex, zoomDomain.endIndex + 1);
    if (visibleData.length === 0) return [0, 60];

    // Get the time range of visible data
    const minTime = visibleData[0].timestamp;
    const maxTime = visibleData[visibleData.length - 1].timestamp;

    // If we have very few points, create a fixed window
    // This ensures points don't cluster in the center
    const timeRange = maxTime - minTime;
    const minWindow = 50; // Minimum 50 second window

    if (timeRange < minWindow) {
      // Align to the right side - show most recent data on the right
      return [maxTime - minWindow, maxTime];
    }

    return [minTime, maxTime];
  }, [chartData, zoomDomain]);

  // Memoize CustomTooltip component to prevent recreation on every render
  const CustomTooltip = memo(({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;

      // Check if this is a fill point
      const isFill = data.isBuy !== undefined;

      if (isFill) {
        // Find the closest price point to show distance
        const visibleData = chartData.slice(zoomDomain.startIndex, zoomDomain.endIndex + 1);
        if (visibleData.length === 0) return null;

        const closestPoint = visibleData.reduce((prev, curr) => {
          return Math.abs(curr.timestamp - data.timestamp) < Math.abs(prev.timestamp - data.timestamp) ? curr : prev;
        }, visibleData[0]);

        const priceDiff = closestPoint ? (data.price - closestPoint.price) : 0;
        const priceDiffPercent = closestPoint ? ((priceDiff / closestPoint.price) * 100) : 0;

        return (
          <div className="bg-gray-900 p-3 border border-gray-700 rounded text-white text-sm">
            <p className="font-bold text-yellow-400">{data.side} FILL</p>
            <p>Time: {data.time}</p>
            <p>Fill Price: ${formatPrice(data.price)}</p>
            <p>Size: {data.size?.toFixed(8)}</p>
            {closestPoint && (
              <>
                <p className="mt-2 text-xs text-gray-400">Price at fill time: ${formatPrice(closestPoint.price)}</p>
                <p className={`text-xs font-bold ${priceDiff > 0 ? 'text-green-400' : 'text-red-400'}`}>
                  Distance: {priceDiff > 0 ? '+' : ''}{formatPrice(Math.abs(priceDiff))} ({priceDiffPercent > 0 ? '+' : ''}{priceDiffPercent.toFixed(3)}%)
                </p>
              </>
            )}
          </div>
        );
      }

      return (
        <div className="bg-gray-900 p-3 border border-gray-700 rounded text-white text-sm">
          <p>Time: {data.time}</p>
          <p>Price: ${formatPrice(data.price)}</p>
          <p>Volume: {data.volume?.toFixed(4) || 'N/A'}</p>
        </div>
      );
    }
    return null;
  });

  // Add reference lines for open orders (more prominent)
  // Limit to 10 most recent orders to reduce render load
  const orderLines = useMemo(() => {
    return openOrders?.slice(0, 10).map((order, idx) => {
      const price = parseFloat(order.price);
      return (
        <ReferenceLine
          key={`order-${idx}`}
          yAxisId="price"
          y={price}
          stroke={order.side === 'BUY' ? '#10b981' : '#ef4444'}
          strokeWidth={2}
          strokeDasharray="8 4"
          label={{
            value: `${order.side} $${formatPrice(price)}`,
            position: 'insideTopRight',
            fill: order.side === 'BUY' ? '#10b981' : '#ef4444',
            fontSize: 11,
            fontWeight: 'bold',
          }}
        />
      );
    }) || [];
  }, [openOrders, formatPrice]);

  // Remove horizontal fill lines - they create too much clutter
  // We'll rely on fill dots and connectors instead for better visibility

  // Prepare fill scatter data - show most recent fills regardless of time range
  const fillScatterData = useMemo(() => {
    if (!fills || fills.length === 0) return [];

    // Map most recent fills to chart data format
    // Show up to 50 most recent fills to reduce render load
    const recentFills = fills
      .slice(0, 50)
      .map(fill => {
        const fillTimestamp = new Date(fill.trade_time).getTime() / 1000;
        return {
          time: new Date(fill.trade_time).toLocaleTimeString(),
          timestamp: fillTimestamp,
          price: parseFloat(fill.price),
          side: fill.side,
          size: parseFloat(fill.size),
          isBuy: fill.side === 'BUY',
        };
      });

    return recentFills;
  }, [fills]);

  // Enhanced fill markers with better visibility
  const FillDot = memo((props) => {
    const { cx, cy, payload } = props;

    // Debug: log what we're receiving
    if (!cx || !cy) return null;
    if (!payload || payload.isBuy === undefined) return null;

    const color = payload.isBuy ? '#10b981' : '#ef4444';
    const label = payload.isBuy ? 'B' : 'S';

    return (
      <g>
        {/* Outer glow circle for better visibility */}
        <circle
          cx={cx}
          cy={cy}
          r={10}
          fill={color}
          opacity={0.3}
        />
        {/* Main dot */}
        <circle
          cx={cx}
          cy={cy}
          r={8}
          fill={color}
          stroke="#fff"
          strokeWidth={2.5}
        />
        {/* Label */}
        <text
          x={cx}
          y={cy + 1}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#fff"
          fontSize={10}
          fontWeight="bold"
        >
          {label}
        </text>
      </g>
    );
  });

  // Optimized connector data - only show significant price differences
  const connectorData = useMemo(() => {
    if (fillScatterData.length === 0 || chartData.length === 0) return [];

    // For each fill, find the closest price point and calculate connector
    return fillScatterData
      .map((fill, idx) => {
        // Find the price data point closest to this fill's timestamp from ALL chart data
        const closestPoint = chartData.reduce((prev, curr) => {
          return Math.abs(curr.timestamp - fill.timestamp) < Math.abs(prev.timestamp - fill.timestamp) ? curr : prev;
        });

        if (!closestPoint) return null;

        const priceDiff = Math.abs(fill.price - closestPoint.price);
        const priceDiffPercent = (priceDiff / closestPoint.price) * 100;

        // Only show connector if difference is > 0.1% (more meaningful threshold)
        if (priceDiffPercent < 0.1) return null;

        return {
          key: `connector-${idx}`,
          timestamp: fill.timestamp,
          fillPrice: fill.price,
          marketPrice: closestPoint.price,
          color: fill.isBuy ? '#10b981' : '#ef4444',
          priceDiff,
          priceDiffPercent,
        };
      })
      .filter(Boolean)
      .slice(0, 20); // Limit to 20 most recent significant fills
  }, [fillScatterData, chartData]);

  const visibleCandles = zoomDomain.endIndex - zoomDomain.startIndex + 1;

  // Calculate fill statistics for better visibility
  const fillStats = useMemo(() => {
    if (!fillScatterData || fillScatterData.length === 0) return null;

    const buyFills = fillScatterData.filter(f => f.isBuy).length;
    const sellFills = fillScatterData.length - buyFills;
    const significantFills = connectorData.length;

    // Debug: check if fills are in visible range
    if (chartData.length > 0 && fillScatterData.length > 0) {
      const visibleData = chartData.slice(zoomDomain.startIndex, zoomDomain.endIndex + 1);
      const minTime = visibleData[0]?.timestamp;
      const maxTime = visibleData[visibleData.length - 1]?.timestamp;
      const fillTimes = fillScatterData.map(f => f.timestamp);
      console.log('Chart time range:', minTime, 'to', maxTime);
      console.log('Fill timestamps:', fillTimes.slice(0, 3));
      console.log('Fills in range:', fillScatterData.filter(f => f.timestamp >= minTime && f.timestamp <= maxTime).length);
    }

    return { buyFills, sellFills, significantFills, total: fillScatterData.length };
  }, [fillScatterData, connectorData, chartData, zoomDomain]);

  // Screenshot functionality
  const chartContainerRef = useRef(null);
  const [isCapturing, setIsCapturing] = useState(false);

  const handleScreenshot = useCallback(async () => {
    if (!chartContainerRef.current || isCapturing) return;

    try {
      setIsCapturing(true);

      // Debug: Log session data
      console.log('[Screenshot] Session data:', sessionData);

      // Hide any tooltips before capturing
      const tooltips = document.querySelectorAll('.recharts-tooltip-wrapper');
      const originalTooltipDisplay = [];
      tooltips.forEach((tooltip, idx) => {
        originalTooltipDisplay[idx] = tooltip.style.display;
        tooltip.style.display = 'none';
      });

      // Create a temporary overlay with PnL info
      const overlay = document.createElement('div');
      overlay.style.position = 'absolute';
      overlay.style.bottom = '100px'; // Position above the brush/zoom control
      overlay.style.left = '80px'; // Left side to not block chart, after Y-axis
      overlay.style.backgroundColor = 'rgba(17, 24, 39, 0.98)';
      overlay.style.border = '2px solid #4b5563';
      overlay.style.borderRadius = '8px';
      overlay.style.padding = '16px';
      overlay.style.zIndex = '1000';
      overlay.style.fontFamily = 'system-ui, -apple-system, sans-serif';
      overlay.style.minWidth = '250px';
      overlay.style.boxShadow = '0 4px 6px rgba(0, 0, 0, 0.5)';

      // Build PnL overlay content - access sessionData properties directly
      const pnlPercent = sessionData?.pnlPercent ?? 0;
      const entryPrice = sessionData?.entryPrice ?? null;
      const totalQuantity = sessionData?.totalQuantity ?? 0;
      const sessionActive = sessionData?.sessionActive ?? false;
      const sessionFills = sessionData?.sessionFills ?? [];

      console.log('[Screenshot] Session data received:', sessionData);
      console.log('[Screenshot] Extracted values:', { pnlPercent, entryPrice, totalQuantity, sessionActive, fillsCount: sessionFills.length });
      console.log('[Screenshot] Total fills from props:', fills?.length);

      const pnlColor = pnlPercent > 0 ? '#10b981' : pnlPercent < 0 ? '#ef4444' : '#9ca3af';

      // Check if we have session data OR just fills to display
      // Show full PnL overlay if: session is active, OR we have tracked fills, OR we have a non-zero PnL, OR we have an entry price
      const hasSessionData = sessionActive || sessionFills.length > 0 || pnlPercent !== 0 || entryPrice !== null;
      const totalFillsCount = fills?.length || 0;

      console.log('[Screenshot] hasSessionData:', hasSessionData, '| sessionActive:', sessionActive, '| sessionFills:', sessionFills.length, '| pnlPercent:', pnlPercent, '| entryPrice:', entryPrice);

      if (hasSessionData) {
        overlay.innerHTML = `
          <div style="color: white;">
            <div style="font-size: 16px; font-weight: bold; margin-bottom: 12px; color: #e5e7eb; border-bottom: 2px solid #4b5563; padding-bottom: 8px;">
              📊 Session PnL
            </div>
            <div style="margin-bottom: 10px;">
              <div style="font-size: 12px; color: #9ca3af; margin-bottom: 4px;">PnL %</div>
              <div style="font-size: 28px; font-weight: bold; color: ${pnlColor};">
                ${pnlPercent > 0 ? '+' : ''}${pnlPercent.toFixed(2)}%
              </div>
            </div>
            ${entryPrice ? `
              <div style="margin-bottom: 8px; display: flex; justify-content: space-between;">
                <span style="font-size: 12px; color: #9ca3af;">Entry:</span>
                <span style="font-size: 12px; color: #60a5fa; font-weight: 600;">$${entryPrice.toFixed(2)}</span>
              </div>
            ` : ''}
            ${currentPrice ? `
              <div style="margin-bottom: 8px; display: flex; justify-content: space-between;">
                <span style="font-size: 12px; color: #9ca3af;">Current:</span>
                <span style="font-size: 12px; color: #ffffff; font-weight: 600;">$${currentPrice.toFixed(2)}</span>
              </div>
            ` : ''}
            <div style="margin-bottom: 8px; display: flex; justify-content: space-between;">
              <span style="font-size: 12px; color: #9ca3af;">Position:</span>
              <span style="font-size: 12px; color: #fbbf24; font-weight: 600;">${totalQuantity.toFixed(4)}</span>
            </div>
            <div style="margin-bottom: 8px; display: flex; justify-content: space-between;">
              <span style="font-size: 12px; color: #9ca3af;">Fills:</span>
              <span style="font-size: 12px; color: #ffffff; font-weight: 600;">${sessionFills.length}</span>
            </div>
            <div style="margin-top: 12px; padding-top: 10px; border-top: 1px solid #4b5563;">
              <div style="font-size: 11px; font-weight: 600; color: ${sessionActive ? '#10b981' : '#9ca3af'};">
                ${sessionActive ? '● ACTIVE SESSION' : '○ SESSION STOPPED'}
              </div>
            </div>
            <div style="margin-top: 10px; font-size: 10px; color: #6b7280;">
              ${new Date().toLocaleString()}
            </div>
          </div>
        `;
      } else {
        // Minimal overlay if no session data - show fills count and helpful message
        overlay.innerHTML = `
          <div style="color: white;">
            <div style="font-size: 16px; font-weight: bold; margin-bottom: 10px; color: #e5e7eb; border-bottom: 2px solid #4b5563; padding-bottom: 8px;">
              📊 ${productId}
            </div>
            ${currentPrice ? `
              <div style="margin-bottom: 8px; display: flex; justify-content: space-between;">
                <span style="font-size: 12px; color: #9ca3af;">Price:</span>
                <span style="font-size: 14px; color: #ffffff; font-weight: 600;">$${currentPrice.toFixed(2)}</span>
              </div>
            ` : ''}
            ${totalFillsCount > 0 ? `
              <div style="margin-bottom: 8px; display: flex; justify-content: space-between;">
                <span style="font-size: 12px; color: #9ca3af;">Total Fills:</span>
                <span style="font-size: 12px; color: #ffffff; font-weight: 600;">${totalFillsCount}</span>
              </div>
              <div style="margin-top: 10px; padding: 8px; background: rgba(251, 191, 36, 0.1); border: 1px solid #fbbf24; border-radius: 4px;">
                <div style="font-size: 11px; color: #fbbf24; text-align: center;">
                  ⚠️ No active session<br/>
                  <span style="font-size: 10px; color: #9ca3af;">Start a session to track PnL</span>
                </div>
              </div>
            ` : ''}
            <div style="margin-top: 10px; padding-top: 8px; border-top: 1px solid #4b5563;">
              <div style="font-size: 10px; color: #6b7280;">
                ${new Date().toLocaleString()}
              </div>
            </div>
          </div>
        `;
      }

      // Temporarily add overlay to chart container
      chartContainerRef.current.style.position = 'relative';
      chartContainerRef.current.appendChild(overlay);

      // Wait a bit for the overlay to render
      await new Promise(resolve => setTimeout(resolve, 200));

      // Capture the screenshot
      const canvas = await html2canvas(chartContainerRef.current, {
        backgroundColor: '#030712',
        scale: 2, // Higher quality
        logging: false,
        useCORS: true,
        ignoreElements: (element) => {
          // Ignore the screenshot button itself
          return element.classList?.contains('screenshot-button');
        }
      });

      // Remove the overlay
      chartContainerRef.current.removeChild(overlay);

      // Restore tooltips
      tooltips.forEach((tooltip, idx) => {
        tooltip.style.display = originalTooltipDisplay[idx];
      });

      // Convert canvas to blob and copy to clipboard
      canvas.toBlob(async (blob) => {
        try {
          await navigator.clipboard.write([
            new ClipboardItem({
              'image/png': blob
            })
          ]);

          // Show success message
          alert('📸 Chart screenshot copied to clipboard!');
        } catch (err) {
          console.error('Failed to copy to clipboard:', err);

          // Fallback: download the image
          const url = canvas.toDataURL('image/png');
          const link = document.createElement('a');
          link.download = `chart-${productId}-${Date.now()}.png`;
          link.href = url;
          link.click();

          alert('📸 Screenshot downloaded (clipboard not supported)');
        }
      });

    } catch (error) {
      console.error('Screenshot failed:', error);
      alert('Failed to capture screenshot. Please try again.');
    } finally {
      setIsCapturing(false);
    }
  }, [sessionData, currentPrice, productId, isCapturing]);

  return (
    <div ref={chartContainerRef} className="w-full h-full bg-gray-950 p-4 rounded-lg">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-white text-lg font-bold">
          {productId} - Real-Time Price (Showing {visibleCandles} of {data?.length || 0})
        </h2>
        <div className="flex gap-4 items-center text-sm">
          {fillStats && (
            <>
              <div className="text-gray-400">
                Fills: <span className="text-green-400">{fillStats.buyFills}B</span> / <span className="text-red-400">{fillStats.sellFills}S</span>
              </div>
              {fillStats.significantFills > 0 && (
                <div className="text-yellow-400">
                  {fillStats.significantFills} with slippage
                </div>
              )}
            </>
          )}
          <button
            onClick={handleScreenshot}
            disabled={isCapturing}
            className={`screenshot-button px-3 py-1.5 rounded font-semibold transition-colors ${
              isCapturing
                ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
            title="Screenshot chart with PnL and copy to clipboard"
          >
            {isCapturing ? '📸 Capturing...' : '📸 Screenshot'}
          </button>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={500}>
        <ComposedChart
          data={chartData.slice(zoomDomain.startIndex, zoomDomain.endIndex + 1)}
          margin={{ top: 20, right: 80, left: 60, bottom: 20 }}
          syncId="priceChart"
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#333" />
          <XAxis
            dataKey="timestamp"
            stroke="#888"
            tick={{ fontSize: 12 }}
            tickFormatter={(timestamp) => new Date(timestamp * 1000).toLocaleTimeString()}
            type="number"
            domain={xAxisDomain}
            scale="time"
          />
          {/* Price Y-axis (left) */}
          <YAxis
            yAxisId="price"
            stroke="#888"
            tick={{ fontSize: 12 }}
            domain={yDomain}
            tickFormatter={(value) => `$${formatPrice(value)}`}
          />
          {/* Volume Y-axis (right) */}
          <YAxis
            yAxisId="volume"
            orientation="right"
            stroke="#82ca9d"
            tick={{ fontSize: 12 }}
            tickFormatter={(value) => value.toFixed(2)}
          />
          <Tooltip content={<CustomTooltip />} animationDuration={0} />
          <Legend />

          {/* Define gradient for price area */}
          <defs>
            <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.02} />
            </linearGradient>
          </defs>

          {/* Price area fill for depth perception */}
          <Area
            yAxisId="price"
            type="monotone"
            dataKey="price"
            fill="url(#priceGradient)"
            stroke="none"
            isAnimationActive={false}
          />

          {/* Real-time price line with visible dots - only show dots every 5 points for performance */}
          <Line
            yAxisId="price"
            type="monotone"
            dataKey="price"
            stroke="#3b82f6"
            strokeWidth={3}
            dot={(props) => {
              // Only render dots every 5 data points to reduce render load
              if (props.index % 5 === 0) {
                return <circle cx={props.cx} cy={props.cy} r={3} fill="#3b82f6" stroke="#1e40af" strokeWidth={1} />;
              }
              return null;
            }}
            name="Price"
            isAnimationActive={false}
          />

          {/* Volume as secondary visualization */}
          <Bar yAxisId="volume" dataKey="volume" fill="#82ca9d" opacity={0.3} name="Volume" />

          {/* Open Orders */}
          {orderLines}

          {/* Fill to price connectors - show distance from price (only significant differences) */}
          {connectorData.map((connector) => (
            <ReferenceLine
              key={connector.key}
              yAxisId="price"
              segment={[
                { x: connector.timestamp, y: connector.fillPrice },
                { x: connector.timestamp, y: connector.marketPrice }
              ]}
              stroke={connector.color}
              strokeWidth={2}
              strokeDasharray="4 2"
              opacity={0.7}
            />
          ))}

          {/* Fill markers - individual dots at exact fill locations */}
          {(() => {
            if (fillScatterData.length > 0) {
              console.log(`Rendering ${fillScatterData.length} fill dots`, fillScatterData.slice(0, 2));
            }
            return fillScatterData.map((fill, idx) => {
              const color = fill.isBuy ? '#10b981' : '#ef4444';
              const label = fill.isBuy ? 'B' : 'S';

              return (
                <ReferenceDot
                  key={`fill-${idx}`}
                  x={fill.timestamp}
                  y={fill.price}
                  yAxisId="price"
                  r={8}
                  fill={color}
                  stroke="#fff"
                  strokeWidth={2.5}
                  isFront={true}
                  label={{
                    value: label,
                    position: 'center',
                    fill: '#fff',
                    fontSize: 10,
                    fontWeight: 'bold'
                  }}
                />
              );
            });
          })()}

          {/* Brush for zooming and panning - uses full data */}
          <Brush
            key={brushKey}
            data={chartData}
            dataKey="timestamp"
            height={30}
            stroke="#3b82f6"
            fill="#1e293b"
            startIndex={zoomDomain.startIndex}
            endIndex={zoomDomain.endIndex}
            onChange={(domain) => {
              if (domain && domain.startIndex !== undefined && domain.endIndex !== undefined) {
                setZoomDomain({ startIndex: domain.startIndex, endIndex: domain.endIndex });
                setIsManualZoom(true); // User manually adjusted zoom
              }
            }}
            travellerWidth={10}
            tickFormatter={(timestamp) => new Date(timestamp * 1000).toLocaleTimeString()}
          />
        </ComposedChart>
      </ResponsiveContainer>

      {/* Zoom Controls */}
      <div className="flex gap-2 mt-2 justify-center">
        <button
          onClick={() => {
            const range = zoomDomain.endIndex - zoomDomain.startIndex;
            const newRange = Math.max(10, Math.floor(range / 2));
            const center = Math.floor((zoomDomain.startIndex + zoomDomain.endIndex) / 2);
            const newDomain = {
              startIndex: Math.max(0, center - Math.floor(newRange / 2)),
              endIndex: Math.min(chartData.length - 1, center + Math.floor(newRange / 2))
            };
            setZoomDomain(newDomain);
            setIsManualZoom(true);
            setBrushKey(prev => prev + 1);
          }}
          className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm"
        >
          Zoom In
        </button>
        <button
          onClick={() => {
            const range = zoomDomain.endIndex - zoomDomain.startIndex;
            const newRange = Math.min(chartData.length, range * 2);
            const center = Math.floor((zoomDomain.startIndex + zoomDomain.endIndex) / 2);
            const newDomain = {
              startIndex: Math.max(0, center - Math.floor(newRange / 2)),
              endIndex: Math.min(chartData.length - 1, center + Math.floor(newRange / 2))
            };
            setZoomDomain(newDomain);
            setIsManualZoom(true);
            setBrushKey(prev => prev + 1);
          }}
          className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm"
        >
          Zoom Out
        </button>
        <button
          onClick={() => {
            const startIdx = Math.max(0, chartData.length - 600);
            setZoomDomain({ startIndex: startIdx, endIndex: chartData.length - 1 });
            setIsManualZoom(false); // Re-enable auto-scroll
            setBrushKey(prev => prev + 1);
          }}
          className="px-3 py-1 bg-gray-600 hover:bg-gray-700 text-white rounded text-sm"
        >
          Reset Zoom (10m)
        </button>
        <button
          onClick={() => {
            setZoomDomain({ startIndex: 0, endIndex: chartData.length - 1 });
            setIsManualZoom(true);
            setBrushKey(prev => prev + 1);
          }}
          className="px-3 py-1 bg-gray-600 hover:bg-gray-700 text-white rounded text-sm"
        >
          View All
        </button>
        <button
          onClick={() => {
            if (onClearChart) {
              onClearChart();
              setChartData([]);
              prevDataLengthRef.current = 0;
              setIsManualZoom(false);
            }
          }}
          className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-sm"
        >
          Clear Chart
        </button>
      </div>

      {/* Order and Fill Info */}
      <div className="grid grid-cols-2 gap-4 mt-6">
        <div className="bg-gray-900 p-4 rounded">
          <h3 className="text-green-400 font-bold mb-2">Open Orders ({openOrders?.length || 0})</h3>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {openOrders?.map((order, idx) => (
              <div key={idx} className="text-sm text-gray-300 border-l-2 border-green-400 pl-2">
                <p>{order.side} {order.size} @ ${formatPrice(parseFloat(order.price))}</p>
                <p className="text-xs text-gray-500">{order.id}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-gray-900 p-4 rounded">
          <h3 className="text-yellow-400 font-bold mb-2">Recent Fills ({fills?.length || 0})</h3>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {fills?.slice(0, 5).map((fill, idx) => (
              <div key={idx} className="text-sm text-gray-300 border-l-2 border-yellow-400 pl-2">
                <p>{fill.side} {fill.size} @ ${formatPrice(parseFloat(fill.price))}</p>
                <p className="text-xs text-gray-500">
                  {fill.trade_time ? new Date(fill.trade_time).toLocaleString() :
                   fill.created_at ? new Date(fill.created_at).toLocaleString() : 'Invalid Date'}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// Memoize component to prevent unnecessary re-renders
export default memo(CandlestickChart, (prevProps, nextProps) => {
  // Only re-render if data actually changed
  return (
    prevProps.productId === nextProps.productId &&
    prevProps.data === nextProps.data &&
    prevProps.openOrders === nextProps.openOrders &&
    prevProps.fills === nextProps.fills
  );
});

