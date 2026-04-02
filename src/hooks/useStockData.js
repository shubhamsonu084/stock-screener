import { useState, useEffect, useCallback } from 'react';
import { fetchDailyPrices } from '../services/api';

/**
 * Fetches raw daily OHLCV prices for a ticker.
 * All technical indicators are computed on the frontend (utils/indicators.js).
 *
 * @param {string} ticker   — stock symbol
 * @param {number} refreshKey — increment to trigger a background refresh (e.g. every 60s)
 */
export function useStockData(ticker, refreshKey = 0) {
  const [prices,     setPrices]     = useState(null);
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!ticker) return;
    let cancelled = false;

    setLoading(true);
    setError(null);

    fetchDailyPrices(ticker)
      .then((data) => { if (!cancelled) setPrices(data); })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [ticker, refreshKey, retryCount]);

  const retry = useCallback(() => setRetryCount((c) => c + 1), []);

  return { prices, loading, error, retry };
}
