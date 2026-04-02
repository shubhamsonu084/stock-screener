import axios from 'axios';

const BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:5001/api';

const client = axios.create({ baseURL: BASE_URL });

// ─── Detect Alpha Vantage soft rate-limit (HTTP 200, but with Note/Information) ──
client.interceptors.response.use((response) => {
  const d = response.data;
  if (d && typeof d === 'object') {
    const msg = d.Note ?? d.Information ?? null;
    if (msg) {
      const err = new Error(msg);
      err.isRateLimit = true;
      return Promise.reject(err);
    }
  }
  return response;
});

// --- Stock price/OHLCV data ---
export const fetchDailyPrices = (ticker) =>
  client.get(`/stocks/daily/${ticker}`).then((r) => r.data);

// --- Technical indicators ---
export const fetchRSI = (ticker) =>
  client.get(`/stocks/rsi/${ticker}`).then((r) => r.data);

export const fetchMACD = (ticker) =>
  client.get(`/stocks/macd/${ticker}`).then((r) => r.data);

export const fetchSMA = (ticker, period) =>
  client.get(`/stocks/sma/${ticker}?period=${period}`).then((r) => r.data);

export const fetchEMA = (ticker, period) =>
  client.get(`/stocks/ema/${ticker}?period=${period}`).then((r) => r.data);

export const fetchBollingerBands = (ticker) =>
  client.get(`/stocks/bbands/${ticker}`).then((r) => r.data);

// --- Fundamental data ---
export const fetchBalanceSheet = (ticker) =>
  client.get(`/fundamentals/balance-sheet/${ticker}`).then((r) => r.data);

export const fetchIncomeStatement = (ticker) =>
  client.get(`/fundamentals/income/${ticker}`).then((r) => r.data);

export const fetchCashFlow = (ticker) =>
  client.get(`/fundamentals/cashflow/${ticker}`).then((r) => r.data);

export const fetchOverview = (ticker) =>
  client.get(`/fundamentals/overview/${ticker}`).then((r) => r.data);

// --- News ---
export const fetchMarketNews = (ticker) =>
  client.get(`/news/${ticker}`).then((r) => r.data);

// --- AI Analysis ---
export const fetchAIAnalysis = (ticker, payload) =>
  client.post(`/analyze/${ticker}`, payload).then((r) => r.data);
