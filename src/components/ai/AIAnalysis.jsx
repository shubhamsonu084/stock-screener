/**
 * AIAnalysis — calls Claude claude-sonnet-4-20250514 directly from the browser.
 *
 * Requires REACT_APP_CLAUDE_API_KEY in .env.
 * Note: the key is bundled into the JavaScript. Acceptable for a personal dashboard;
 * route through the Express backend if you need key secrecy.
 */
import { useState, useMemo } from 'react';
import Anthropic from '@anthropic-ai/sdk';
import { normalizePrices, fmtBig } from '../../utils/normalizeAlphaVantage';
import { buildTechnicalSummary } from '../../utils/indicators';

// ─── System prompt (exact as specified) ──────────────────────────────────────

const SYSTEM_PROMPT = `You are a professional equity analyst combining technical and fundamental analysis to produce actionable trade recommendations. Use frameworks from:
- Benjamin Graham's "The Intelligent Investor" (margin of safety, intrinsic value)
- John Murphy's "Technical Analysis of the Financial Markets" (trend, momentum, patterns)
- "Security Analysis" by Graham & Dodd (earnings power, asset value)
- Aswath Damodaran's valuation principles (DCF, relative valuation)

Given stock data, produce:
1. TECHNICAL SIGNAL: Bullish / Bearish / Neutral with reasoning (cite which indicators)
2. FUNDAMENTAL SIGNAL: Undervalued / Fairly Valued / Overvalued with reasoning
3. NEWS SENTIMENT: Positive / Negative / Mixed
4. TARGET PRICE: 12-month target with methodology (P/E expansion, DCF, or comps)
5. BUY ZONE: Price range to accumulate with reasoning (support levels, margin of safety)
6. SELL ZONE: Price range to take profits with reasoning (resistance, overvaluation)
7. OVERALL CONVICTION: Strong Buy / Buy / Hold / Sell / Strong Sell
8. RISK FACTORS: Top 3 risks to your thesis
9. REFERENCES: Cite the specific books/principles you applied

Respond ONLY with a single valid JSON object. No markdown fences, no extra text. Use this exact schema:
{
  "technicalSignal": {
    "rating": "Bullish|Bearish|Neutral",
    "reasoning": "string",
    "indicators": ["string", "string", "string"]
  },
  "fundamentalSignal": {
    "rating": "Undervalued|Fairly Valued|Overvalued",
    "reasoning": "string",
    "metrics": ["string", "string", "string"]
  },
  "newsSentiment": {
    "rating": "Positive|Negative|Mixed",
    "reasoning": "string",
    "topHeadlines": ["string", "string"]
  },
  "targetPrice": number,
  "targetMethodology": "string",
  "buyZone": { "low": number, "high": number, "reasoning": "string" },
  "sellZone": { "low": number, "high": number, "reasoning": "string" },
  "overallConviction": "Strong Buy|Buy|Hold|Sell|Strong Sell",
  "riskFactors": ["string", "string", "string"],
  "references": [
    { "book": "string", "author": "string", "principle": "string" }
  ]
}`;

// ─── Payload builder ──────────────────────────────────────────────────────────

function buildFundamentalSummary(fundamentalData) {
  const pf  = (v) => { const n = parseFloat(v); return isNaN(n) ? null : n; };
  const ov  = fundamentalData?.overview          ?? {};
  const is  = fundamentalData?.incomeStatement?.annualReports?.[0]  ?? {};
  const bs  = fundamentalData?.balanceSheet?.annualReports?.[0]     ?? {};
  const cf  = fundamentalData?.cashFlow?.annualReports?.[0]         ?? {};

  const revenue     = pf(is.totalRevenue);
  const grossProfit = pf(is.grossProfit);
  const opIncome    = pf(is.operatingIncome);
  const netIncome   = pf(is.netIncome);
  const equity      = pf(bs.totalShareholderEquity);
  const totalLiab   = pf(bs.totalLiabilities ?? bs.totalLiabilitiesAndShareholderEquity);
  const currAssets  = pf(bs.totalCurrentAssets);
  const currLiab    = pf(bs.totalCurrentLiabilities);
  const opCF        = pf(cf.operatingCashflow);
  const capex       = pf(cf.capitalExpenditures);
  const mktCap      = pf(ov.MarketCapitalization);

  const pct  = (n, d) => (n != null && d ? `${(n / d * 100).toFixed(1)}%` : 'N/A');
  const rat  = (a, b) => (a != null && b && b !== 0 ? `${(a / b).toFixed(2)}x` : 'N/A');
  const fmt  = (v) => (v != null ? fmtBig(v) : 'N/A');

  const fcf     = opCF != null && capex != null ? opCF - Math.abs(capex) : null;
  const fcfYield = fcf != null && mktCap ? `${(fcf / mktCap * 100).toFixed(2)}%` : 'N/A';
  const divYield = pf(ov.DividendYield);

  return [
    `--- VALUATION RATIOS (${ov.Symbol ?? ''}) ---`,
    `P/E: ${ov.PERatio ?? 'N/A'}x  |  P/B: ${ov.PriceToBookRatio ?? 'N/A'}x  |  EV/EBITDA: ${ov.EVToEBITDA ?? 'N/A'}x`,
    `Beta: ${ov.Beta ?? 'N/A'}  |  Market Cap: ${fmt(mktCap)}`,
    `Dividend Yield: ${divYield ? (divYield * 100).toFixed(2) + '%' : 'None'}  |  52W High: $${ov['52WeekHigh'] ?? 'N/A'}  Low: $${ov['52WeekLow'] ?? 'N/A'}`,
    ``,
    `--- PROFITABILITY (FY${is.fiscalDateEnding?.slice(0, 4) ?? 'N/A'}) ---`,
    `Revenue: ${fmt(revenue)}  |  Gross Profit: ${fmt(grossProfit)}  |  Net Income: ${fmt(netIncome)}`,
    `Gross Margin: ${pct(grossProfit, revenue)}  |  Op Margin: ${pct(opIncome, revenue)}  |  Net Margin: ${pct(netIncome, revenue)}`,
    `EPS: $${is.reportedEPS ?? is.eps ?? 'N/A'}  |  EBITDA: ${fmt(pf(is.ebitda))}`,
    ``,
    `--- FINANCIAL HEALTH ---`,
    `Current Ratio: ${rat(currAssets, currLiab)}  |  Debt/Equity: ${rat(totalLiab, equity)}`,
    `ROE: ${pct(netIncome, equity)}  |  Op Cash Flow: ${fmt(opCF)}  |  CapEx: ${fmt(capex != null ? Math.abs(capex) : null)}`,
    `Free Cash Flow: ${fmt(fcf)}  |  FCF Yield: ${fcfYield}`,
  ].join('\n');
}

function buildNewsSummary(headlines) {
  if (!headlines?.length) return 'No recent news available.';
  return headlines
    .slice(0, 12)
    .map((h) => `- [${h.sentiment ?? 'Neutral'}${h.score != null ? ` ${parseFloat(h.score).toFixed(2)}` : ''}] ${h.title}`)
    .join('\n');
}

function buildUserContent(ticker, technicalSummary, fundamentalSummary, newsSummary) {
  return `## Stock: ${ticker}

### TECHNICAL INDICATORS (calculated from daily price data)
${technicalSummary}

### FUNDAMENTAL ANALYSIS
${fundamentalSummary}

### RECENT NEWS & SENTIMENT
${newsSummary}

Analyze this data and return your structured JSON assessment.`;
}

// ─── Conviction styles ────────────────────────────────────────────────────────

const CONVICTION_CONFIG = {
  'Strong Buy':  { bg: 'bg-green-950/70',  border: 'border-green-700',  text: 'text-green-400',  dot: 'bg-green-400'  },
  'Buy':         { bg: 'bg-green-950/40',  border: 'border-green-800',  text: 'text-green-300',  dot: 'bg-green-300'  },
  'Hold':        { bg: 'bg-yellow-950/50', border: 'border-yellow-700', text: 'text-yellow-300', dot: 'bg-yellow-300' },
  'Sell':        { bg: 'bg-orange-950/50', border: 'border-orange-700', text: 'text-orange-300', dot: 'bg-orange-300' },
  'Strong Sell': { bg: 'bg-red-950/60',   border: 'border-red-700',    text: 'text-red-400',    dot: 'bg-red-400'    },
};

const SIGNAL_CONFIG = {
  Bullish:        { text: 'text-green-400',  bg: 'bg-green-500/10'  },
  Bearish:        { text: 'text-red-400',    bg: 'bg-red-500/10'    },
  Neutral:        { text: 'text-yellow-400', bg: 'bg-yellow-500/10' },
  Undervalued:    { text: 'text-green-400',  bg: 'bg-green-500/10'  },
  'Fairly Valued':{ text: 'text-yellow-400', bg: 'bg-yellow-500/10' },
  Overvalued:     { text: 'text-red-400',    bg: 'bg-red-500/10'    },
  Positive:       { text: 'text-green-400',  bg: 'bg-green-500/10'  },
  Negative:       { text: 'text-red-400',    bg: 'bg-red-500/10'    },
  Mixed:          { text: 'text-yellow-400', bg: 'bg-yellow-500/10' },
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function ConvictionBadge({ rating }) {
  if (!rating) return null;
  const cfg = CONVICTION_CONFIG[rating] ?? CONVICTION_CONFIG['Hold'];
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold tracking-wide ${cfg.bg} ${cfg.border} ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {rating.toUpperCase()}
    </span>
  );
}

function SignalBadge({ rating }) {
  if (!rating) return null;
  const cfg = SIGNAL_CONFIG[rating] ?? { text: 'text-gray-400', bg: 'bg-gray-500/10' };
  return (
    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase tracking-wider ${cfg.bg} ${cfg.text}`}>
      {rating}
    </span>
  );
}

function PriceBox({ label, value, sub, color = 'text-white' }) {
  return (
    <div className="bg-bg-secondary rounded-lg p-4 text-center min-w-0 flex-1">
      <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-2xl font-bold tabular-nums ${color}`}>{value}</p>
      {sub && <p className="text-[10px] text-gray-500 mt-1 leading-tight">{sub}</p>}
    </div>
  );
}

function AccordionSection({ icon, title, rating, isOpen, onToggle, children }) {
  return (
    <div className="border border-gray-700/60 rounded-lg overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-bg-secondary/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <span className="text-base">{icon}</span>
          <span className="text-sm font-medium text-gray-200">{title}</span>
          <SignalBadge rating={rating} />
        </div>
        <span className={`text-gray-500 text-xs transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>▼</span>
      </button>
      {isOpen && (
        <div className="px-4 pb-4 pt-1 border-t border-gray-700/40 space-y-2">
          {children}
        </div>
      )}
    </div>
  );
}

function BulletList({ items, color = 'text-accent-blue' }) {
  if (!items?.length) return null;
  return (
    <ul className="space-y-1">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2 text-xs text-gray-300 leading-relaxed">
          <span className={`mt-1 shrink-0 w-1.5 h-1.5 rounded-full ${color.replace('text-', 'bg-')}`} />
          {item}
        </li>
      ))}
    </ul>
  );
}

function LoadingState({ ticker }) {
  return (
    <div className="rounded-lg bg-bg-secondary border border-gray-700/50 p-8 text-center space-y-4">
      {/* Animated spinner */}
      <div className="flex justify-center">
        <div className="relative w-12 h-12">
          <div className="absolute inset-0 rounded-full border-2 border-gray-700" />
          <div className="absolute inset-0 rounded-full border-2 border-t-accent-blue border-r-transparent border-b-transparent border-l-transparent animate-spin" />
        </div>
      </div>
      <div>
        <p className="text-sm font-medium text-gray-200">Analyzing {ticker}…</p>
        <p className="text-xs text-gray-500 mt-1">
          Claude is synthesizing technical signals, fundamentals, and news sentiment
        </p>
      </div>
      {/* Skeleton lines */}
      <div className="space-y-2 text-left animate-pulse pt-2">
        {[90, 75, 85, 60, 70].map((w, i) => (
          <div key={i} className="h-2.5 bg-gray-700/60 rounded" style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  );
}

function EmptyState({ ticker, canRun }) {
  return (
    <div className="rounded-lg border border-dashed border-gray-700 p-8 text-center">
      <p className="text-3xl mb-3">🤖</p>
      <p className="text-sm text-gray-300 font-medium mb-1">AI Analysis Ready</p>
      <p className="text-xs text-gray-500 leading-relaxed max-w-sm mx-auto">
        {canRun
          ? `Click "Run Analysis" to get Claude's assessment of ${ticker} combining technical signals, fundamentals, and news sentiment — with citations from Graham, Murphy, and Damodaran.`
          : 'Load price data first by selecting a stock from the sidebar.'}
      </p>
    </div>
  );
}

function formatTimestamp(date) {
  if (!date) return null;
  return date.toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: 'numeric', minute: '2-digit',
  });
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AIAnalysis({ ticker, rawPrices, fundamentalData, headlines }) {
  const [analysis,         setAnalysis]         = useState(null);
  const [loading,          setLoading]          = useState(false);
  const [error,            setError]            = useState(null);
  const [timestamp,        setTimestamp]        = useState(null);
  const [expandedSection,  setExpandedSection]  = useState(null);

  // Pre-build the user message so button press is instant
  const { technicalSummary, fundamentalSummary, newsSummary } = useMemo(() => {
    if (!rawPrices) return {};
    const priceData = normalizePrices(rawPrices, 300);
    return {
      technicalSummary:  buildTechnicalSummary(priceData),
      fundamentalSummary: buildFundamentalSummary(fundamentalData),
      newsSummary:        buildNewsSummary(headlines),
    };
  }, [rawPrices, fundamentalData, headlines]);

  const runAnalysis = async () => {
    if (!process.env.REACT_APP_CLAUDE_API_KEY) {
      setError('REACT_APP_CLAUDE_API_KEY is not set in .env');
      return;
    }
    setLoading(true);
    setError(null);
    setAnalysis(null);
    setExpandedSection(null);

    try {
      // Direct browser → Anthropic API call
      // dangerouslyAllowBrowser suppresses the Node-only warning in the SDK
      const client = new Anthropic({
        apiKey: process.env.REACT_APP_CLAUDE_API_KEY,
        dangerouslyAllowBrowser: true,
      });

      const userContent = buildUserContent(
        ticker,
        technicalSummary ?? 'No price data',
        fundamentalSummary ?? 'No fundamental data',
        newsSummary ?? 'No news data',
      );

      const message = await client.messages.create({
        model:      'claude-sonnet-4-20250514',
        max_tokens: 2000,
        system:     SYSTEM_PROMPT,
        messages:   [{ role: 'user', content: userContent }],
      });

      const raw  = message.content[0].text.trim();
      // Strip any accidental markdown code fences
      const json = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
      const parsed = JSON.parse(json);

      setAnalysis(parsed);
      setTimestamp(new Date());
      // Open the technical section by default
      setExpandedSection('technical');
    } catch (err) {
      setError(`Analysis failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const toggle = (id) => setExpandedSection((prev) => (prev === id ? null : id));

  const cfg = analysis?.overallConviction
    ? CONVICTION_CONFIG[analysis.overallConviction] ?? CONVICTION_CONFIG['Hold']
    : null;

  return (
    <div className="card space-y-5">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-sm font-semibold text-gray-200">AI-Powered Analysis</h2>
            {analysis && <ConvictionBadge rating={analysis.overallConviction} />}
          </div>
          <p className="text-[10px] text-gray-600">
            claude-sonnet-4-20250514 · Graham · Murphy · Graham &amp; Dodd · Damodaran
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <button
            onClick={runAnalysis}
            disabled={loading || !rawPrices}
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-accent-blue text-white
                       rounded hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? (
              <>
                <span className="w-3 h-3 border border-white/40 border-t-white rounded-full animate-spin" />
                Analyzing…
              </>
            ) : (
              <>↺ {analysis ? 'Regenerate' : 'Run Analysis'}</>
            )}
          </button>
          {timestamp && (
            <p className="text-[9px] text-gray-600">⏱ {formatTimestamp(timestamp)}</p>
          )}
        </div>
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="flex items-start gap-2 p-3 rounded bg-accent-red/10 border border-accent-red/30">
          <span className="text-accent-red text-sm shrink-0">⚠</span>
          <p className="text-xs text-accent-red leading-relaxed">{error}</p>
        </div>
      )}

      {/* ── Loading ── */}
      {loading && <LoadingState ticker={ticker} />}

      {/* ── Analysis results ── */}
      {analysis && !loading && (
        <div className="space-y-5">

          {/* Price targets row */}
          <div>
            <p className="text-[10px] text-gray-500 uppercase tracking-wider font-semibold mb-2">Price Targets</p>
            <div className="flex gap-3">
              <PriceBox
                label="12-Month Target"
                value={`$${Number(analysis.targetPrice).toFixed(2)}`}
                sub={analysis.targetMethodology}
                color="text-accent-blue"
              />
              <PriceBox
                label="Buy Zone"
                value={`$${Number(analysis.buyZone?.low).toFixed(0)} – $${Number(analysis.buyZone?.high).toFixed(0)}`}
                sub="Accumulate range"
                color="text-accent-green"
              />
              <PriceBox
                label="Sell Zone"
                value={`$${Number(analysis.sellZone?.low).toFixed(0)} – $${Number(analysis.sellZone?.high).toFixed(0)}`}
                sub="Take profit range"
                color="text-accent-red"
              />
            </div>
          </div>

          {/* Buy / Sell zone reasoning pills */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {analysis.buyZone?.reasoning && (
              <div className="bg-green-950/20 border border-green-900/40 rounded-lg p-3">
                <p className="text-[9px] text-green-500 uppercase tracking-wider font-semibold mb-1">Buy Zone Rationale</p>
                <p className="text-xs text-gray-300 leading-relaxed">{analysis.buyZone.reasoning}</p>
              </div>
            )}
            {analysis.sellZone?.reasoning && (
              <div className="bg-red-950/20 border border-red-900/40 rounded-lg p-3">
                <p className="text-[9px] text-red-500 uppercase tracking-wider font-semibold mb-1">Sell Zone Rationale</p>
                <p className="text-xs text-gray-300 leading-relaxed">{analysis.sellZone.reasoning}</p>
              </div>
            )}
          </div>

          {/* Accordion signal sections */}
          <div className="space-y-2">

            {/* Technical Signal */}
            <AccordionSection
              icon="📈"
              title="Technical Signal"
              rating={analysis.technicalSignal?.rating}
              isOpen={expandedSection === 'technical'}
              onToggle={() => toggle('technical')}
            >
              <p className="text-xs text-gray-300 leading-relaxed">{analysis.technicalSignal?.reasoning}</p>
              {analysis.technicalSignal?.indicators?.length > 0 && (
                <div className="mt-2">
                  <p className="text-[9px] text-gray-500 uppercase tracking-wider mb-1.5">Indicator Readings</p>
                  <BulletList items={analysis.technicalSignal.indicators} color="text-accent-blue" />
                </div>
              )}
            </AccordionSection>

            {/* Fundamental Signal */}
            <AccordionSection
              icon="📊"
              title="Fundamental Signal"
              rating={analysis.fundamentalSignal?.rating}
              isOpen={expandedSection === 'fundamental'}
              onToggle={() => toggle('fundamental')}
            >
              <p className="text-xs text-gray-300 leading-relaxed">{analysis.fundamentalSignal?.reasoning}</p>
              {analysis.fundamentalSignal?.metrics?.length > 0 && (
                <div className="mt-2">
                  <p className="text-[9px] text-gray-500 uppercase tracking-wider mb-1.5">Key Metrics Referenced</p>
                  <BulletList items={analysis.fundamentalSignal.metrics} color="text-accent-yellow" />
                </div>
              )}
            </AccordionSection>

            {/* News Sentiment */}
            <AccordionSection
              icon="📰"
              title="News Sentiment"
              rating={analysis.newsSentiment?.rating}
              isOpen={expandedSection === 'news'}
              onToggle={() => toggle('news')}
            >
              <p className="text-xs text-gray-300 leading-relaxed">{analysis.newsSentiment?.reasoning}</p>
              {analysis.newsSentiment?.topHeadlines?.length > 0 && (
                <div className="mt-2">
                  <p className="text-[9px] text-gray-500 uppercase tracking-wider mb-1.5">Headlines Cited</p>
                  <BulletList items={analysis.newsSentiment.topHeadlines} color="text-gray-400" />
                </div>
              )}
            </AccordionSection>
          </div>

          {/* Risk Factors */}
          {analysis.riskFactors?.length > 0 && (
            <div className="bg-orange-950/20 border border-orange-900/30 rounded-lg p-4">
              <p className="text-[10px] text-orange-400 uppercase tracking-wider font-semibold mb-3">
                ⚠ Risk Factors
              </p>
              <ol className="space-y-2">
                {analysis.riskFactors.map((risk, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-xs text-gray-300 leading-relaxed">
                    <span className="shrink-0 w-5 h-5 rounded-full bg-orange-950/60 border border-orange-800/60
                                     text-orange-400 text-[10px] font-bold flex items-center justify-center mt-0.5">
                      {i + 1}
                    </span>
                    {risk}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* References */}
          {analysis.references?.length > 0 && (
            <div className="border-t border-gray-700/40 pt-4">
              <p className="text-[10px] text-gray-500 uppercase tracking-wider font-semibold mb-3">
                📚 Analysis Framework &amp; References
              </p>
              <div className="space-y-2">
                {analysis.references.map((ref, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="shrink-0 w-1 h-full rounded-full bg-accent-blue/40 self-stretch mt-1" />
                    <div>
                      <p className="text-xs font-medium text-gray-300">
                        <span className="italic">{ref.book}</span>
                        {ref.author && <span className="text-gray-500 font-normal"> — {ref.author}</span>}
                      </p>
                      <p className="text-[10px] text-gray-500 leading-relaxed mt-0.5">{ref.principle}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}

      {/* ── Empty state ── */}
      {!analysis && !loading && (
        <>
          {/* Payload preview so user can see what data will be sent */}
          {technicalSummary && (
            <details className="group">
              <summary className="text-[10px] text-gray-600 cursor-pointer hover:text-gray-400 transition-colors select-none">
                ▶ Preview data being sent to Claude
              </summary>
              <pre className="mt-2 text-[9px] text-gray-600 bg-bg-secondary rounded p-3 overflow-x-auto leading-4 max-h-40 overflow-y-auto">
                {technicalSummary}
                {'\n\n'}
                {fundamentalSummary}
              </pre>
            </details>
          )}
          <EmptyState ticker={ticker} canRun={!!rawPrices} />
        </>
      )}

    </div>
  );
}
