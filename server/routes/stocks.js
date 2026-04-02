/**
 * Stock data routes
 *
 * PRICE DATA  → Yahoo Finance v8 chart API (no key, no rate limit)
 * FUNDAMENTALS → Alpha Vantage (key required, 25/day free tier)
 *                Results cached in-memory for 24 h so repeated stock views
 *                don't burn extra quota.
 */

const express = require('express');
const axios   = require('axios');
const router  = express.Router();

// ─── Yahoo Finance helpers ────────────────────────────────────────────────────

const YF_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
};

const YF_CHART  = 'https://query1.finance.yahoo.com/v8/finance/chart';

// Yahoo tickers use '-' instead of '.' (BRK.B → BRK-B)
const yfTicker = (t) => t.replace(/\./g, '-');

// ─── Alpha Vantage helpers ────────────────────────────────────────────────────

const AV_BASE = 'https://www.alphavantage.co/query';
const avKey   = () => process.env.ALPHA_VANTAGE_API_KEY;

/** In-memory fundamental cache: key → { data, expiresAt } */
const fundCache = new Map();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function cacheGet(key) {
  const entry = fundCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) { fundCache.delete(key); return null; }
  return entry.data;
}

function cacheSet(key, data) {
  fundCache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

async function avFetch(params, res, cacheKey) {
  if (cacheKey) {
    const cached = cacheGet(cacheKey);
    if (cached) { return res.json(cached); }
  }

  try {
    const { data } = await axios.get(AV_BASE, { params: { ...params, apikey: avKey() } });
    if (data['Note'] || data['Information']) {
      return res.status(429).json({
        error: 'Alpha Vantage rate limit reached (25 requests/day free tier). Wait until tomorrow or upgrade at alphavantage.co/premium.',
      });
    }
    if (cacheKey) cacheSet(cacheKey, data);
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
}

// ─── Price Data (Yahoo Finance) ───────────────────────────────────────────────

router.get('/daily/:ticker', async (req, res) => {
  try {
    const ticker = yfTicker(req.params.ticker);
    const now    = Math.floor(Date.now() / 1000);
    const from   = now - 2 * 365 * 24 * 3600; // 2 years back

    const { data } = await axios.get(`${YF_CHART}/${ticker}`, {
      headers: YF_HEADERS,
      params:  { interval: '1d', period1: from, period2: now },
    });

    const result = data?.chart?.result?.[0];
    if (!result) throw new Error('No chart data returned for ' + ticker);

    const timestamps = result.timestamp ?? [];
    const quote      = result.indicators?.quote?.[0] ?? {};
    const adjclose   = result.indicators?.adjclose?.[0]?.adjclose ?? [];

    // Build Alpha Vantage-compatible "Time Series (Daily)" object
    const timeSeries = {};
    timestamps.forEach((ts, i) => {
      const close = quote.close?.[i];
      if (close == null) return;                             // skip null days
      const date = new Date(ts * 1000).toISOString().split('T')[0];
      timeSeries[date] = {
        '1. open':           String(quote.open?.[i]   ?? close),
        '2. high':           String(quote.high?.[i]   ?? close),
        '3. low':            String(quote.low?.[i]    ?? close),
        '4. close':          String(close),
        '5. adjusted close': String(adjclose[i]        ?? close),
        '6. volume':         String(quote.volume?.[i]  ?? 0),
      };
    });

    res.json({ 'Time Series (Daily)': timeSeries });
  } catch (err) {
    console.error('[yahoo/daily]', req.params.ticker, err.message);
    res.status(502).json({ error: err.message });
  }
});

// ─── Fundamental Data (Alpha Vantage, cached 24 h) ───────────────────────────

router.get('/balance-sheet/:ticker', (req, res) => {
  const t = req.params.ticker;
  avFetch({ function: 'BALANCE_SHEET', symbol: t }, res, `bs:${t}`);
});

router.get('/income/:ticker', (req, res) => {
  const t = req.params.ticker;
  avFetch({ function: 'INCOME_STATEMENT', symbol: t }, res, `is:${t}`);
});

router.get('/cashflow/:ticker', (req, res) => {
  const t = req.params.ticker;
  avFetch({ function: 'CASH_FLOW', symbol: t }, res, `cf:${t}`);
});

router.get('/overview/:ticker', (req, res) => {
  const t = req.params.ticker;
  avFetch({ function: 'OVERVIEW', symbol: t }, res, `ov:${t}`);
});

// ─── Legacy indicator routes (no longer called, kept for safety) ─────────────
router.get('/rsi/:ticker',    (req, res) => avFetch({ function: 'RSI',    symbol: req.params.ticker, interval: 'daily', time_period: 14,  series_type: 'close' }, res));
router.get('/macd/:ticker',   (req, res) => avFetch({ function: 'MACD',   symbol: req.params.ticker, interval: 'daily', series_type: 'close' }, res));
router.get('/sma/:ticker',    (req, res) => avFetch({ function: 'SMA',    symbol: req.params.ticker, interval: 'daily', time_period: req.query.period || 50, series_type: 'close' }, res));
router.get('/ema/:ticker',    (req, res) => avFetch({ function: 'EMA',    symbol: req.params.ticker, interval: 'daily', time_period: req.query.period || 20, series_type: 'close' }, res));
router.get('/bbands/:ticker', (req, res) => avFetch({ function: 'BBANDS', symbol: req.params.ticker, interval: 'daily', time_period: 20, series_type: 'close' }, res));

module.exports = router;
