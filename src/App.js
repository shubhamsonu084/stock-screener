import { useState, useEffect, useCallback } from 'react';
import { DEFAULT_TICKER } from './constants/stocks';
import { normalizePrices } from './utils/normalizeAlphaVantage';

import NewsTicker         from './components/NewsTicker';
import StockSelector      from './components/StockSelector';
import TechnicalChart     from './components/charts/TechnicalChart';
import FundamentalAnalysis from './components/fundamentals/FundamentalAnalysis';
import AIAnalysis         from './components/ai/AIAnalysis';
import ErrorBoundary, { ErrorCard } from './components/ErrorBoundary';
import { ChartSkeleton, FundamentalSkeleton } from './components/SkeletonLoader';

import { useStockData }    from './hooks/useStockData';
import { useFundamentals } from './hooks/useFundamentals';
import { useNews }         from './hooks/useNews';

// ─── Auto-refresh interval ────────────────────────────────────────────────────
const REFRESH_INTERVAL_MS = 60_000; // 60 seconds

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtTime(date) {
  if (!date) return null;
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const [ticker,      setTicker]      = useState(DEFAULT_TICKER);
  const [priceCache,  setPriceCache]  = useState({});
  const [refreshKey,  setRefreshKey]  = useState(0);
  const [lastUpdated, setLastUpdated] = useState(null);

  // ── Hooks ──
  const { prices,  loading: pricesLoading, error: pricesError, retry: retryPrices }
    = useStockData(ticker, refreshKey);

  const { data: fundamentalData, loading: fundLoading, error: fundError, retry: retryFund }
    = useFundamentals(ticker, refreshKey);

  const { headlines, loading: newsLoading } = useNews(ticker);

  // ── Auto-refresh every 60s ──
  useEffect(() => {
    const id = setInterval(() => setRefreshKey((k) => k + 1), REFRESH_INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  // ── Populate price cache & track last updated ──
  useEffect(() => {
    if (!prices) return;
    const data = normalizePrices(prices, 3);
    if (data.length >= 2) {
      const curr   = data[data.length - 1].close;
      const prev   = data[data.length - 2].close;
      const change = curr - prev;
      const pct    = (change / prev) * 100;
      setPriceCache((c) => ({ ...c, [ticker]: { price: curr, change, pct } }));
      setLastUpdated(new Date());
    }
  }, [prices, ticker]);

  // ── When ticker changes, clear last-updated ──
  const handleTickerChange = useCallback((t) => {
    setTicker(t);
    setLastUpdated(null);
  }, []);

  const isLoading = pricesLoading || fundLoading || newsLoading;
  const info      = priceCache[ticker];

  return (
    <div className="h-screen flex flex-col bg-bg-primary text-gray-100 overflow-hidden">

      {/* ── News ticker — full width ── */}
      <NewsTicker headlines={headlines} />

      {/* ── Body: sidebar (30%) + main (70%) ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── LEFT: Stock selector sidebar ── */}
        <aside className="w-[30%] max-w-xs shrink-0 flex flex-col bg-bg-secondary border-r border-gray-700 overflow-hidden">
          <div className="px-3 py-3 border-b border-gray-700 flex items-center gap-2">
            {/* Pulsing green dot indicates live dashboard */}
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-green opacity-60" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-accent-green" />
            </span>
            <h1 className="text-xs font-bold text-white tracking-tight uppercase">
              Market Dashboard
            </h1>
          </div>
          <StockSelector
            selectedTicker={ticker}
            onChange={handleTickerChange}
            priceCache={priceCache}
          />
        </aside>

        {/* ── RIGHT: Main content ── */}
        <main className="flex-1 flex flex-col overflow-hidden">

          {/* Sticky header bar */}
          <header className="shrink-0 z-20 bg-bg-secondary/95 backdrop-blur border-b border-gray-700
                             px-5 py-2.5 flex items-center justify-between gap-4">
            {/* Left: ticker + price badge */}
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-base font-bold text-white">{ticker}</span>
              {info && (
                <>
                  <span className="text-sm font-semibold text-gray-200 tabular-nums">
                    ${info.price.toFixed(2)}
                  </span>
                  <span className={`text-xs font-medium tabular-nums
                    ${info.pct >= 0 ? 'text-accent-green' : 'text-accent-red'}`}>
                    {info.pct >= 0 ? '▲' : '▼'} {Math.abs(info.pct).toFixed(2)}%
                  </span>
                </>
              )}
              {isLoading && (
                <span className="text-xs text-gray-500 animate-pulse">Fetching…</span>
              )}
            </div>

            {/* Right: last-updated clock */}
            <div className="flex items-center gap-2 shrink-0">
              {lastUpdated && (
                <span className="text-[10px] text-gray-500 tabular-nums">
                  Updated {fmtTime(lastUpdated)}
                </span>
              )}
              <span className="text-[10px] text-gray-600">
                ↺ auto-refresh 60s
              </span>
            </div>
          </header>

          {/* Scrollable content area */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">

            {/* ── Technical Chart — full width ── */}
            <section>
              <ErrorBoundary label="Chart failed to render" onRetry={retryPrices}>
                {pricesError ? (
                  <ErrorCard
                    label="Failed to load price data"
                    message={pricesError}
                    onRetry={retryPrices}
                  />
                ) : pricesLoading && !prices ? (
                  <ChartSkeleton />
                ) : (
                  <TechnicalChart ticker={ticker} rawPrices={prices} />
                )}
              </ErrorBoundary>
            </section>

            {/* ── Bottom row: Fundamentals (left) + AI Analysis (right) ── */}
            <div className="grid grid-cols-2 gap-5 items-start">

              {/* Fundamental Analysis */}
              <section>
                <ErrorBoundary label="Fundamentals panel crashed" onRetry={retryFund}>
                  {fundError ? (
                    <ErrorCard
                      label="Failed to load fundamental data"
                      message={fundError}
                      onRetry={retryFund}
                      compact
                    />
                  ) : fundLoading && !fundamentalData?.overview ? (
                    <FundamentalSkeleton />
                  ) : (
                    <FundamentalAnalysis
                      data={fundamentalData}
                      loading={fundLoading}
                      error={fundError}
                    />
                  )}
                </ErrorBoundary>
              </section>

              {/* AI Analysis */}
              <section>
                <ErrorBoundary label="AI panel crashed">
                  <AIAnalysis
                    ticker={ticker}
                    rawPrices={prices}
                    fundamentalData={fundamentalData}
                    headlines={headlines}
                  />
                </ErrorBoundary>
              </section>

            </div>

          </div>
        </main>
      </div>
    </div>
  );
}
