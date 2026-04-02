import { useState, useEffect } from 'react';
import { fetchMarketNews } from '../services/api';

export function useNews(ticker) {
  const [headlines, setHeadlines] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!ticker) return;
    setLoading(true);
    setError(null);

    fetchMarketNews(ticker)
      .then((items) => setHeadlines(items))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [ticker]);

  return { headlines, loading, error };
}
