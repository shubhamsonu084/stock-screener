/**
 * Technical indicator calculations.
 * Input:  data = [{ date, open, high, low, close, volume }] — oldest first
 * Output: lightweight-charts compatible arrays: [{ time: 'YYYY-MM-DD', value }]
 *
 * All functions work on the raw normalized price array from normalizePrices().
 */

// ─── Simple Moving Average ────────────────────────────────────────────────────
export function calcSMA(data, period) {
  const result = [];
  if (data.length < period) return result;

  let sum = 0;
  for (let i = 0; i < period; i++) sum += data[i].close;
  result.push({ time: data[period - 1].date, value: sum / period });

  for (let i = period; i < data.length; i++) {
    sum += data[i].close - data[i - period].close;
    result.push({ time: data[i].date, value: sum / period });
  }
  return result;
}

// ─── Exponential Moving Average ──────────────────────────────────────────────
export function calcEMA(data, period) {
  if (data.length < period) return [];
  const k = 2 / (period + 1);
  const result = [];

  // Seed: first EMA = first SMA
  let ema = 0;
  for (let i = 0; i < period; i++) ema += data[i].close;
  ema /= period;
  result.push({ time: data[period - 1].date, value: ema });

  for (let i = period; i < data.length; i++) {
    ema = data[i].close * k + ema * (1 - k);
    result.push({ time: data[i].date, value: ema });
  }
  return result;
}

// ─── Bollinger Bands (SMA ± N × σ) ───────────────────────────────────────────
export function calcBollingerBands(data, period = 20, multiplier = 2) {
  const upper = [], middle = [], lower = [];
  if (data.length < period) return { upper, middle, lower };

  for (let i = period - 1; i < data.length; i++) {
    const slice = data.slice(i - period + 1, i + 1).map((d) => d.close);
    const mean  = slice.reduce((a, b) => a + b, 0) / period;
    const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / period;
    const sd   = Math.sqrt(variance);
    const time = data[i].date;

    upper.push({ time, value: mean + multiplier * sd });
    middle.push({ time, value: mean });
    lower.push({ time, value: mean - multiplier * sd });
  }
  return { upper, middle, lower };
}

// ─── Relative Strength Index (Wilder smoothing) ───────────────────────────────
export function calcRSI(data, period = 14) {
  const result = [];
  if (data.length <= period) return result;

  let avgGain = 0, avgLoss = 0;
  // Initial average from first `period` changes
  for (let i = 1; i <= period; i++) {
    const diff = data[i].close - data[i - 1].close;
    if (diff > 0) avgGain += diff / period;
    else          avgLoss += (-diff) / period;
  }

  const toRSI = (g, l) => (l === 0 ? 100 : 100 - 100 / (1 + g / l));
  result.push({ time: data[period].date, value: toRSI(avgGain, avgLoss) });

  for (let i = period + 1; i < data.length; i++) {
    const diff = data[i].close - data[i - 1].close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    // Wilder smoothing
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    result.push({ time: data[i].date, value: toRSI(avgGain, avgLoss) });
  }
  return result;
}

// ─── MACD (Fast EMA − Slow EMA, Signal EMA of MACD) ──────────────────────────
export function calcMACD(data, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
  const empty = { macd: [], signal: [], histogram: [] };
  if (data.length < slowPeriod + signalPeriod) return empty;

  const kFast = 2 / (fastPeriod + 1);
  const kSlow = 2 / (slowPeriod + 1);
  const kSig  = 2 / (signalPeriod + 1);

  // Seed fast EMA with SMA over first fastPeriod bars
  let emaFast = data.slice(0, fastPeriod).reduce((s, d) => s + d.close, 0) / fastPeriod;
  // Advance fast EMA up to index slowPeriod-1
  for (let i = fastPeriod; i < slowPeriod; i++) {
    emaFast = data[i].close * kFast + emaFast * (1 - kFast);
  }
  // Seed slow EMA
  let emaSlow = data.slice(0, slowPeriod).reduce((s, d) => s + d.close, 0) / slowPeriod;

  // Build MACD line
  const macdLine = [];
  for (let i = slowPeriod; i < data.length; i++) {
    emaFast = data[i].close * kFast + emaFast * (1 - kFast);
    emaSlow = data[i].close * kSlow + emaSlow * (1 - kSlow);
    macdLine.push({ time: data[i].date, value: emaFast - emaSlow });
  }

  if (macdLine.length < signalPeriod) return empty;

  // Seed signal EMA
  let sigEMA = macdLine.slice(0, signalPeriod).reduce((s, d) => s + d.value, 0) / signalPeriod;

  const macdResult = [], signalResult = [], histResult = [];
  for (let i = signalPeriod; i < macdLine.length; i++) {
    sigEMA = macdLine[i].value * kSig + sigEMA * (1 - kSig);
    macdResult.push(macdLine[i]);
    signalResult.push({ time: macdLine[i].time, value: sigEMA });
    const h = macdLine[i].value - sigEMA;
    histResult.push({
      time:  macdLine[i].time,
      value: h,
      color: h >= 0 ? '#3fb95099' : '#f8514999',
    });
  }
  return { macd: macdResult, signal: signalResult, histogram: histResult };
}

// ─── Fibonacci Retracement (52-week swing high / low) ─────────────────────────
export function calcFib52Week(data) {
  // Use last 252 trading days (≈1 year)
  const period = data.length >= 252 ? data.slice(-252) : data;
  const high52 = Math.max(...period.map((d) => d.high));
  const low52  = Math.min(...period.map((d) => d.low));
  const range  = high52 - low52;

  return [
    { level: 0,     label: '0%',    price: high52,                 color: '#ef4444' },
    { level: 0.236, label: '23.6%', price: high52 - 0.236 * range, color: '#f97316' },
    { level: 0.382, label: '38.2%', price: high52 - 0.382 * range, color: '#eab308' },
    { level: 0.5,   label: '50%',   price: high52 - 0.5   * range, color: '#9ca3af' },
    { level: 0.618, label: '61.8%', price: high52 - 0.618 * range, color: '#3b82f6' },
    { level: 0.786, label: '78.6%', price: high52 - 0.786 * range, color: '#8b5cf6' },
    { level: 1,     label: '100%',  price: low52,                  color: '#22c55e' },
  ];
}

// ─── Build a rich plain-text technical summary for the AI prompt ─────────────
export function buildTechnicalSummary(data) {
  if (!data || data.length < 30) return 'Insufficient price data.';

  const d        = data[data.length - 1];
  const prev     = data[data.length - 2];
  const dayChange = prev ? ((d.close - prev.close) / prev.close * 100) : null;

  // Indicators
  const rsiArr    = calcRSI(data, 14);
  const sma50Arr  = calcSMA(data, 50);
  const sma200Arr = calcSMA(data, 200);
  const ema20Arr  = calcEMA(data, 20);
  const macdRes   = calcMACD(data);
  const bbRes     = calcBollingerBands(data, 20);
  const fibLevels = calcFib52Week(data);

  const latestRSI    = rsiArr[rsiArr.length - 1]?.value;
  const latestSMA50  = sma50Arr[sma50Arr.length - 1]?.value;
  const latestSMA200 = sma200Arr[sma200Arr.length - 1]?.value;
  const latestEMA20  = ema20Arr[ema20Arr.length - 1]?.value;
  const latestMACD   = macdRes.macd[macdRes.macd.length - 1]?.value;
  const latestSig    = macdRes.signal[macdRes.signal.length - 1]?.value;
  const latestHist   = macdRes.histogram[macdRes.histogram.length - 1]?.value;
  const latestBBU    = bbRes.upper[bbRes.upper.length - 1]?.value;
  const latestBBL    = bbRes.lower[bbRes.lower.length - 1]?.value;
  const latestBBM    = bbRes.middle[bbRes.middle.length - 1]?.value;

  // Labels
  const rsiLabel = latestRSI > 70 ? 'OVERBOUGHT' : latestRSI < 30 ? 'OVERSOLD' : 'neutral';
  const macdLabel = latestMACD != null && latestSig != null
    ? latestMACD > latestSig ? 'bullish (MACD above signal)' : 'bearish (MACD below signal)'
    : 'N/A';
  const trendLabel = latestSMA200 != null
    ? d.close > latestSMA200 ? 'above SMA200 — primary uptrend' : 'below SMA200 — primary downtrend'
    : 'N/A';
  const crossLabel = latestSMA50 != null && latestSMA200 != null
    ? latestSMA50 > latestSMA200 ? 'Golden Cross (SMA50 > SMA200 — bullish)' : 'Death Cross (SMA50 < SMA200 — bearish)'
    : 'N/A';

  // Bollinger Band position (0–100%)
  const bbWidth = latestBBU && latestBBL ? latestBBU - latestBBL : null;
  const bbPct   = bbWidth ? Math.round((d.close - latestBBL) / bbWidth * 100) : null;
  const bbLabel = bbPct != null
    ? bbPct > 80 ? `${bbPct}% of band width — near upper band (overbought signal)`
    : bbPct < 20 ? `${bbPct}% of band width — near lower band (oversold signal)`
    : `${bbPct}% of band width — mid-band (neutral)`
    : 'N/A';

  // Nearest Fibonacci levels
  const fibSupport    = fibLevels.filter((f) => f.price < d.close).sort((a, b) => b.price - a.price)[0];
  const fibResistance = fibLevels.filter((f) => f.price > d.close).sort((a, b) => a.price - b.price)[0];
  const fibLabel = [
    fibSupport    ? `nearest support ${fibSupport.label} at $${fibSupport.price.toFixed(2)}`    : null,
    fibResistance ? `nearest resistance ${fibResistance.label} at $${fibResistance.price.toFixed(2)}` : null,
  ].filter(Boolean).join(' | ');

  return [
    `--- PRICE ACTION ---`,
    `Close: $${d.close.toFixed(2)}  Open: $${d.open.toFixed(2)}  High: $${d.high.toFixed(2)}  Low: $${d.low.toFixed(2)}`,
    dayChange != null ? `Day Change: ${dayChange > 0 ? '+' : ''}${dayChange.toFixed(2)}%` : '',
    ``,
    `--- TREND & MOVING AVERAGES ---`,
    `Trend: Price is ${trendLabel}`,
    `SMA50: $${latestSMA50?.toFixed(2)} | SMA200: $${latestSMA200?.toFixed(2)} | EMA20: $${latestEMA20?.toFixed(2)}`,
    `MA Cross Signal: ${crossLabel}`,
    ``,
    `--- MOMENTUM ---`,
    `RSI(14): ${latestRSI?.toFixed(1)} — ${rsiLabel}`,
    `MACD: ${latestMACD?.toFixed(3)} | Signal: ${latestSig?.toFixed(3)} | Histogram: ${latestHist?.toFixed(3)} — ${macdLabel}`,
    ``,
    `--- VOLATILITY (BOLLINGER BANDS 20,2) ---`,
    `Upper: $${latestBBU?.toFixed(2)} | Mid: $${latestBBM?.toFixed(2)} | Lower: $${latestBBL?.toFixed(2)}`,
    `Price Position: ${bbLabel}`,
    ``,
    `--- FIBONACCI RETRACEMENT (52-WEEK HIGH/LOW) ---`,
    fibLabel || 'N/A',
  ].filter((l) => l !== undefined).join('\n');
}
