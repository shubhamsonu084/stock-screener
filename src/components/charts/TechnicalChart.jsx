import { useEffect, useRef, useState, useMemo } from 'react';
import {
  createChart,
  CandlestickSeries,
  LineSeries,
  HistogramSeries,
  LineStyle,
} from 'lightweight-charts';
import { normalizePrices } from '../../utils/normalizeAlphaVantage';
import {
  calcSMA,
  calcEMA,
  calcBollingerBands,
  calcRSI,
  calcMACD,
  calcFib52Week,
} from '../../utils/indicators';

const TIMEFRAMES = ['1M', '3M', '6M', '1Y'];
// Trading days per timeframe
const TF_DAYS = { '1M': 21, '3M': 63, '6M': 126, '1Y': 252 };

// Shared dark theme options for all three chart instances
const baseChartOpts = {
  layout: {
    background: { type: 'solid', color: '#1c2128' },
    textColor: '#9ca3af',
    fontSize: 11,
  },
  grid: {
    vertLines: { color: '#2d333b' },
    horzLines: { color: '#2d333b' },
  },
  crosshair: { mode: 1 },
  rightPriceScale: { borderColor: '#374151' },
  handleScroll: true,
  handleScale: true,
};

// Given a sorted array, return only entries whose .time >= cutoffDate
function since(arr, cutoffDate) {
  return arr.filter((d) => d.time >= cutoffDate);
}

export default function TechnicalChart({ ticker, rawPrices }) {
  const mainRef = useRef(null);
  const rsiRef  = useRef(null);
  const macdRef = useRef(null);

  const [timeframe, setTimeframe] = useState('6M');

  // Normalize all available price data (up to 500 days) once per ticker
  const allData = useMemo(() => {
    if (!rawPrices) return null;
    return normalizePrices(rawPrices, 500);
  }, [rawPrices]);

  useEffect(() => {
    if (!allData || !mainRef.current || !rsiRef.current || !macdRef.current) return;

    // ── Determine display cutoff ─────────────────────────────────────────────
    const displayCount = TF_DAYS[timeframe];
    const cutoffIdx    = Math.max(0, allData.length - displayCount);
    const cutoffDate   = allData[cutoffIdx]?.date ?? allData[0].date;

    // ── Calculate all indicators on FULL dataset (accurate for SMA200, etc.) ─
    const sma50Data  = calcSMA(allData, 50);
    const sma200Data = calcSMA(allData, 200);
    const ema20Data  = calcEMA(allData, 20);
    const bbData     = calcBollingerBands(allData, 20, 2);
    const rsiData    = calcRSI(allData, 14);
    const macdResult = calcMACD(allData, 12, 26, 9);
    const fibLevels  = calcFib52Week(allData);

    // ── Build LW-compatible candlestick array ────────────────────────────────
    const candles = since(
      allData.map((d) => ({ time: d.date, open: d.open, high: d.high, low: d.low, close: d.close })),
      cutoffDate
    );

    const containerWidth = mainRef.current.clientWidth || 800;

    // ── MAIN CHART ────────────────────────────────────────────────────────────
    const mainChart = createChart(mainRef.current, {
      ...baseChartOpts,
      width:  containerWidth,
      height: 380,
      timeScale: {
        borderColor: '#374151',
        timeVisible: false,
        rightOffset: 8,
      },
    });

    // Candlesticks
    const candleSeries = mainChart.addSeries(CandlestickSeries, {
      upColor:          '#3fb950',
      downColor:        '#f85149',
      borderUpColor:    '#3fb950',
      borderDownColor:  '#f85149',
      wickUpColor:      '#3fb950',
      wickDownColor:    '#f85149',
    });
    candleSeries.setData(candles);

    // Fibonacci price lines on candlestick series
    fibLevels.forEach(({ label, price, color }) => {
      candleSeries.createPriceLine({
        price,
        color,
        lineWidth:        1,
        lineStyle:        LineStyle.Dashed,
        axisLabelVisible: true,
        title:            `Fib ${label}`,
      });
    });

    // SMA 50
    const sma50Series = mainChart.addSeries(LineSeries, {
      color: '#3b82f6', lineWidth: 1.5, title: 'SMA50',
      priceLineVisible: false, lastValueVisible: true,
    });
    sma50Series.setData(since(sma50Data, cutoffDate));

    // SMA 200
    const sma200Series = mainChart.addSeries(LineSeries, {
      color: '#f97316', lineWidth: 1.5, title: 'SMA200',
      priceLineVisible: false, lastValueVisible: true,
    });
    sma200Series.setData(since(sma200Data, cutoffDate));

    // EMA 20
    const ema20Series = mainChart.addSeries(LineSeries, {
      color: '#a855f7', lineWidth: 1.5, title: 'EMA20',
      priceLineVisible: false, lastValueVisible: true,
    });
    ema20Series.setData(since(ema20Data, cutoffDate));

    // Bollinger Bands (dashed)
    const bbOpts = { lineWidth: 1, lineStyle: LineStyle.Dashed, priceLineVisible: false, lastValueVisible: false };
    mainChart.addSeries(LineSeries, { ...bbOpts, color: '#38bdf8', title: 'BB Upper' }).setData(since(bbData.upper,  cutoffDate));
    mainChart.addSeries(LineSeries, { ...bbOpts, color: '#4b5563', title: 'BB Mid'   }).setData(since(bbData.middle, cutoffDate));
    mainChart.addSeries(LineSeries, { ...bbOpts, color: '#38bdf8', title: 'BB Lower' }).setData(since(bbData.lower,  cutoffDate));

    // ── RSI CHART ─────────────────────────────────────────────────────────────
    const rsiChart = createChart(rsiRef.current, {
      ...baseChartOpts,
      width:  containerWidth,
      height: 120,
      timeScale: { borderColor: '#374151', timeVisible: false },
      rightPriceScale: {
        borderColor: '#374151',
        scaleMargins: { top: 0.1, bottom: 0.1 },
      },
    });

    const rsiLine = rsiChart.addSeries(LineSeries, {
      color: '#58a6ff', lineWidth: 1.5, title: 'RSI(14)',
      priceLineVisible: false,
    });
    rsiLine.setData(since(rsiData, cutoffDate));
    rsiLine.createPriceLine({ price: 70, color: '#f85149', lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: 'OB' });
    rsiLine.createPriceLine({ price: 50, color: '#374151', lineWidth: 1, lineStyle: LineStyle.Dotted, axisLabelVisible: false, title: '' });
    rsiLine.createPriceLine({ price: 30, color: '#3fb950', lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: 'OS' });

    // ── MACD CHART ────────────────────────────────────────────────────────────
    const macdChart = createChart(macdRef.current, {
      ...baseChartOpts,
      width:  containerWidth,
      height: 120,
      timeScale: {
        borderColor: '#374151',
        timeVisible: true,
        rightOffset: 8,
      },
    });

    macdChart.addSeries(LineSeries, {
      color: '#58a6ff', lineWidth: 1.5, title: 'MACD',
      priceLineVisible: false,
    }).setData(since(macdResult.macd, cutoffDate));

    macdChart.addSeries(LineSeries, {
      color: '#f97316', lineWidth: 1.5, title: 'Signal',
      priceLineVisible: false,
    }).setData(since(macdResult.signal, cutoffDate));

    macdChart.addSeries(HistogramSeries, {
      priceLineVisible: false, lastValueVisible: false,
    }).setData(since(macdResult.histogram, cutoffDate));

    // ── SYNC TIME SCALES ──────────────────────────────────────────────────────
    let isSyncing = false;
    const syncRange = (source, targets) => (range) => {
      if (isSyncing || !range) return;
      isSyncing = true;
      targets.forEach((c) => {
        try { c.timeScale().setVisibleLogicalRange(range); } catch (_) {}
      });
      isSyncing = false;
    };
    mainChart.timeScale().subscribeVisibleLogicalRangeChange(syncRange(mainChart, [rsiChart, macdChart]));
    rsiChart.timeScale().subscribeVisibleLogicalRangeChange(syncRange(rsiChart,  [mainChart, macdChart]));
    macdChart.timeScale().subscribeVisibleLogicalRangeChange(syncRange(macdChart, [mainChart, rsiChart]));

    // ── RESIZE OBSERVER ───────────────────────────────────────────────────────
    const ro = new ResizeObserver((entries) => {
      const w = entries[0].contentRect.width;
      if (w > 0) {
        mainChart.applyOptions({ width: w });
        rsiChart.applyOptions({ width: w });
        macdChart.applyOptions({ width: w });
      }
    });
    // Observe the card wrapper (parent of mainRef)
    const wrapper = mainRef.current.closest('[data-chart-wrapper]');
    if (wrapper) ro.observe(wrapper);

    return () => {
      ro.disconnect();
      mainChart.remove();
      rsiChart.remove();
      macdChart.remove();
    };
  }, [allData, timeframe]);

  if (!rawPrices) {
    return (
      <div className="card flex items-center justify-center" style={{ height: 680 }}>
        <p className="text-gray-500 text-sm animate-pulse">Loading chart data…</p>
      </div>
    );
  }

  return (
    <div className="card p-0 overflow-hidden" data-chart-wrapper>
      {/* ── Header: ticker + timeframe buttons ── */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700">
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-semibold text-gray-200">{ticker} — Technical Analysis</h3>
          {/* Indicator legend */}
          <div className="hidden sm:flex items-center gap-3 text-[10px] text-gray-500">
            <LegendDot color="#3b82f6" label="SMA50" />
            <LegendDot color="#f97316" label="SMA200" />
            <LegendDot color="#a855f7" label="EMA20" />
            <LegendDot color="#38bdf8" label="BB" dashed />
            <span className="text-gray-600">|</span>
            <span>Fib levels on price axis →</span>
          </div>
        </div>
        <div className="flex gap-1">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              onClick={() => setTimeframe(tf)}
              className={`px-2.5 py-1 text-xs rounded transition-colors ${
                timeframe === tf
                  ? 'bg-accent-blue text-white'
                  : 'text-gray-400 hover:bg-gray-700'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {/* ── Main candlestick chart ── */}
      <div ref={mainRef} />

      {/* ── RSI pane ── */}
      <PaneLabel label="RSI (14)" hint="Overbought > 70 · Oversold < 30 (Murphy, Ch. 10)" />
      <div ref={rsiRef} />

      {/* ── MACD pane ── */}
      <PaneLabel label="MACD (12, 26, 9)" hint="Signal crossovers indicate momentum shifts (Murphy, Ch. 10)" />
      <div ref={macdRef} />
    </div>
  );
}

function PaneLabel({ label, hint }) {
  return (
    <div className="flex items-center gap-3 px-4 py-1 bg-bg-secondary border-t border-gray-700/60">
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">{label}</span>
      <span className="text-[9px] text-gray-600 hidden sm:inline">{hint}</span>
    </div>
  );
}

function LegendDot({ color, label, dashed }) {
  return (
    <span className="flex items-center gap-1">
      <span
        className="inline-block w-4 h-0"
        style={{
          borderTop: `2px ${dashed ? 'dashed' : 'solid'} ${color}`,
          verticalAlign: 'middle',
        }}
      />
      <span>{label}</span>
    </span>
  );
}
