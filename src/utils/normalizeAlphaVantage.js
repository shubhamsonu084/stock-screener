/**
 * Converts Alpha Vantage's date-keyed objects into sorted arrays
 * of { date, ...values } suitable for Recharts.
 *
 * All normalizers return newest-first data sliced to `limit` points.
 */

// Always produce an ascending (oldest→newest) array regardless of source order
const toAscending = (arr) => [...arr].sort((a, b) => (a.date < b.date ? -1 : 1));

// TIME_SERIES_DAILY_ADJUSTED → [{ date, open, high, low, close, volume }]
// Works with both Alpha Vantage (descending) and Yahoo Finance (ascending) source order.
export function normalizePrices(raw, limit = 120) {
  const series = raw?.['Time Series (Daily)'] ?? {};
  const arr = Object.entries(series).map(([date, v]) => ({
    date,
    open:   parseFloat(v['1. open']),
    high:   parseFloat(v['2. high']),
    low:    parseFloat(v['3. low']),
    close:  parseFloat(v['4. close']),
    volume: parseInt(v['6. volume'], 10),
  }));
  // Sort ascending then keep the most recent `limit` bars
  return toAscending(arr).slice(-limit);
}

// Technical Analysis: RSI → [{ date, rsi }]
export function normalizeRSI(raw, limit = 120) {
  const series = raw?.['Technical Analysis: RSI'] ?? {};
  const arr = Object.entries(series).map(([date, v]) => ({ date, rsi: parseFloat(v['RSI']) }));
  return toAscending(arr).slice(-limit);
}

// Technical Analysis: MACD → [{ date, macd, signal, hist }]
export function normalizeMACD(raw, limit = 120) {
  const series = raw?.['Technical Analysis: MACD'] ?? {};
  const arr = Object.entries(series).map(([date, v]) => ({
    date, macd: parseFloat(v['MACD']), signal: parseFloat(v['MACD_Signal']), hist: parseFloat(v['MACD_Hist']),
  }));
  return toAscending(arr).slice(-limit);
}

// Technical Analysis: SMA → [{ date, sma }]
export function normalizeSMA(raw, limit = 120) {
  const series = raw?.['Technical Analysis: SMA'] ?? {};
  const arr = Object.entries(series).map(([date, v]) => ({ date, sma: parseFloat(v['SMA']) }));
  return toAscending(arr).slice(-limit);
}

// Technical Analysis: EMA → [{ date, ema }]
export function normalizeEMA(raw, limit = 120) {
  const series = raw?.['Technical Analysis: EMA'] ?? {};
  const arr = Object.entries(series).map(([date, v]) => ({ date, ema: parseFloat(v['EMA']) }));
  return toAscending(arr).slice(-limit);
}

// Technical Analysis: BBANDS → [{ date, upper, middle, lower }]
export function normalizeBBands(raw, limit = 120) {
  const series = raw?.['Technical Analysis: BBANDS'] ?? {};
  const arr = Object.entries(series).map(([date, v]) => ({
    date, upper: parseFloat(v['Real Upper Band']), middle: parseFloat(v['Real Middle Band']), lower: parseFloat(v['Real Lower Band']),
  }));
  return toAscending(arr).slice(-limit);
}

/**
 * Merges multiple date-keyed arrays into one, keyed by date.
 * All arrays must have { date, ...rest } shape.
 */
export function mergeByDate(...arrays) {
  const map = new Map();
  for (const arr of arrays) {
    for (const item of arr) {
      map.set(item.date, { ...map.get(item.date), ...item });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

/** Format a date string to "MMM DD" for axis labels */
export function shortDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Format large numbers (1.2B, 45.3M, etc.) */
export function fmtBig(n) {
  if (n == null || isNaN(n)) return '—';
  if (Math.abs(n) >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (Math.abs(n) >= 1e9)  return `$${(n / 1e9).toFixed(2)}B`;
  if (Math.abs(n) >= 1e6)  return `$${(n / 1e6).toFixed(2)}M`;
  return `$${n.toLocaleString()}`;
}

/** Format percentage */
export function fmtPct(n) {
  if (n == null || isNaN(n)) return '—';
  return `${(n * 100).toFixed(1)}%`;
}
