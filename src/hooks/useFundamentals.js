import { useState, useEffect, useCallback } from 'react';
import {
  fetchBalanceSheet,
  fetchIncomeStatement,
  fetchCashFlow,
  fetchOverview,
} from '../services/api';

/**
 * Fetches all four fundamental endpoints in parallel.
 *
 * @param {string} ticker     — stock symbol
 * @param {number} refreshKey — increment to trigger a background refresh
 */
export function useFundamentals(ticker, refreshKey = 0) {
  const [data, setData] = useState({
    balanceSheet:    null,
    incomeStatement: null,
    cashFlow:        null,
    overview:        null,
  });
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!ticker) return;
    let cancelled = false;

    setLoading(true);
    setError(null);

    Promise.all([
      fetchBalanceSheet(ticker),
      fetchIncomeStatement(ticker),
      fetchCashFlow(ticker),
      fetchOverview(ticker),
    ])
      .then(([balanceSheet, incomeStatement, cashFlow, overview]) => {
        if (!cancelled) setData({ balanceSheet, incomeStatement, cashFlow, overview });
      })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [ticker, refreshKey, retryCount]);

  const retry = useCallback(() => setRetryCount((c) => c + 1), []);

  return { data, loading, error, retry };
}
