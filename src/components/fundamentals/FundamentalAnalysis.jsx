import { useState, useMemo } from 'react';
import { fmtBig } from '../../utils/normalizeAlphaVantage';

// ─── Low-level helpers ─────────────────────────────────────────────────────

/** Parse float, return null on NaN/None */
const pf = (v) => {
  const n = parseFloat(v);
  return isNaN(n) ? null : n;
};

/** Format a ratio or small number */
const fmtNum = (v, dec = 2) => (v == null ? '—' : v.toFixed(dec));

/** Format percentage from decimal (0.15 → "15.0%") */
const fmtPct = (v, dec = 1) => (v == null ? '—' : `${(v * 100).toFixed(dec)}%`);

/** Format percentage already in percent form (15.0 → "15.0%") */
const fmtPctRaw = (v, dec = 1) => (v == null ? '—' : `${v.toFixed(dec)}%`);

/** Year-over-year % change. Returns null if inputs invalid. */
const yoyPct = (curr, prev) => {
  if (curr == null || prev == null || prev === 0) return null;
  return ((curr - prev) / Math.abs(prev)) * 100;
};

// ─── Shared UI pieces ──────────────────────────────────────────────────────

function YoYBadge({ curr, prev, invert = false }) {
  const pct = yoyPct(curr, prev);
  if (pct == null) return <span className="text-gray-700 text-[10px]">—</span>;
  // invert = true means lower is better (e.g. debt, liabilities)
  const positive = invert ? pct <= 0 : pct >= 0;
  return (
    <span className={`text-[10px] font-medium tabular-nums block mt-0.5 ${positive ? 'text-accent-green' : 'text-accent-red'}`}>
      {pct >= 0 ? '▲' : '▼'} {Math.abs(pct).toFixed(1)}%
    </span>
  );
}

/** A single data cell: big value + optional YoY badge below */
function ValueCell({ value, prev, invert, className = '' }) {
  return (
    <td className={`py-2.5 px-4 text-right align-top ${className}`}>
      <span className="text-xs text-gray-200 tabular-nums font-medium">{value}</span>
      {prev !== undefined && <YoYBadge curr={value} prev={prev} invert={invert} />}
    </td>
  );
}

/**
 * Standard table row with alternating background.
 * cells = [{ value: string, raw?: number, prevRaw?: number, invert?: bool }]
 */
function DataRow({ label, cells, isSubRow = false, labelNote = null }) {
  return (
    <tr className={`border-b border-gray-700/20 ${isSubRow ? 'bg-bg-secondary/5' : 'odd:bg-bg-secondary/20'}`}>
      <td className={`py-2.5 px-4 text-xs align-top ${isSubRow ? 'pl-8 text-gray-500 italic' : 'text-gray-300 font-medium'}`}>
        {label}
        {labelNote && <span className="text-gray-600 font-normal not-italic ml-1 text-[10px]">{labelNote}</span>}
      </td>
      {cells.map((cell, i) => (
        <ValueCell
          key={i}
          value={cell.value}
          prev={cell.prevRaw}
          invert={cell.invert}
        />
      ))}
    </tr>
  );
}

/** Separator row with a section label */
function GroupRow({ label }) {
  return (
    <tr className="bg-bg-secondary/40">
      <td colSpan={99} className="py-1.5 px-4 text-[10px] text-gray-500 uppercase tracking-widest font-semibold">
        {label}
      </td>
    </tr>
  );
}

/** Table wrapper with sticky header row */
function DataTable({ years, children }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-gray-700">
            <th className="py-2.5 px-4 text-left text-[10px] text-gray-500 uppercase tracking-wider font-semibold w-52">
              Metric
            </th>
            {years.map((y, i) => (
              <th key={y} className="py-2.5 px-4 text-right text-[10px] text-gray-500 uppercase tracking-wider font-semibold min-w-[110px]">
                {y}
                {i === 0 && <span className="ml-1 text-accent-blue text-[9px]">latest</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** Ratio card used in Balance Sheet calculated ratios section */
function RatioCard({ label, value, threshold, goodAbove, unit = '', note }) {
  let color = 'text-gray-300';
  if (value != null && threshold != null) {
    color = (goodAbove ? value >= threshold : value <= threshold)
      ? 'text-accent-green'
      : value > threshold * 0.8 && value < threshold * 1.2
        ? 'text-accent-yellow'
        : 'text-accent-red';
  }
  return (
    <div className="bg-bg-secondary rounded-lg p-3">
      <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-lg font-bold tabular-nums ${color}`}>
        {value != null ? `${value.toFixed(2)}${unit}` : '—'}
      </p>
      {note && <p className="text-[10px] text-gray-600 mt-1 leading-tight">{note}</p>}
    </div>
  );
}

// ─── Key Metrics Card ──────────────────────────────────────────────────────

function KeyMetricsCard({ overview }) {
  if (!overview) return null;
  // Detect rate limit response (AV returns an empty object or { Note: '...' })
  if (!overview.Symbol && !overview.PERatio) return null;

  const divYield = pf(overview.DividendYield);
  const mktCap   = pf(overview.MarketCapitalization);
  const high52   = pf(overview['52WeekHigh']);
  const low52    = pf(overview['52WeekLow']);

  const metrics = [
    {
      label: 'P/E Ratio',
      value: pf(overview.PERatio) != null ? fmtNum(pf(overview.PERatio), 1) : '—',
      sub:   'Price / EPS (TTM)',
      note:  pf(overview.PERatio) > 25 ? 'Premium valuation' : pf(overview.PERatio) < 15 ? 'Below market avg' : 'Market range',
    },
    {
      label: 'P/B Ratio',
      value: pf(overview.PriceToBookRatio) != null ? fmtNum(pf(overview.PriceToBookRatio), 1) : '—',
      sub:   'Price / Book Value',
      note:  pf(overview.PriceToBookRatio) < 1 ? 'Below book — value signal' : null,
    },
    {
      label: 'EV/EBITDA',
      value: pf(overview.EVToEBITDA) != null ? fmtNum(pf(overview.EVToEBITDA), 1) : '—',
      sub:   'Enterprise Multiple',
      note:  null,
    },
    {
      label: 'Dividend Yield',
      value: divYield ? fmtPct(divYield, 2) : 'None',
      sub:   overview.DividendPerShare && overview.DividendPerShare !== '0'
               ? `$${overview.DividendPerShare}/share`
               : 'No dividend',
      note:  null,
    },
    {
      label: 'Market Cap',
      value: mktCap ? fmtBig(mktCap) : '—',
      sub:   overview.Sector ?? '',
      note:  null,
    },
    {
      label: '52-Week Range',
      value: high52 && low52 ? `$${low52.toFixed(0)} – $${high52.toFixed(0)}` : '—',
      sub:   'Low – High',
      note:  null,
    },
    {
      label: 'Beta',
      value: pf(overview.Beta) != null ? fmtNum(pf(overview.Beta), 2) : '—',
      sub:   'vs. S&P 500',
      note:  null,
    },
    {
      label: 'EPS (TTM)',
      value: pf(overview.EPS) != null ? `$${fmtNum(pf(overview.EPS), 2)}` : '—',
      sub:   `Book Val: $${overview.BookValue ?? '—'}`,
      note:  null,
    },
  ];

  return (
    <div>
      <SectionTitle>Key Metrics</SectionTitle>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {metrics.map(({ label, value, sub, note }) => (
          <div key={label} className="bg-bg-secondary rounded-lg px-3 py-2.5 min-w-0">
            <p className="text-[9px] text-gray-500 uppercase tracking-wider truncate">{label}</p>
            <p className="text-sm font-bold text-white tabular-nums mt-0.5 truncate">{value}</p>
            {sub  && <p className="text-[9px] text-gray-600 truncate mt-0.5">{sub}</p>}
            {note && <p className="text-[9px] text-accent-yellow truncate">{note}</p>}
          </div>
        ))}
      </div>
      {overview.Description && (
        <p className="text-[10px] text-gray-600 mt-2 leading-relaxed line-clamp-2">
          {overview.Description}
        </p>
      )}
    </div>
  );
}

// ─── Income Statement Tab ─────────────────────────────────────────────────

function IncomeTab({ incomeStatement }) {
  const reports = useMemo(() => {
    return (incomeStatement?.annualReports ?? []).slice(0, 3).map((r) => {
      const revenue    = pf(r.totalRevenue);
      const gross      = pf(r.grossProfit);
      const opIncome   = pf(r.operatingIncome);
      const netIncome  = pf(r.netIncome);
      const ebitda     = pf(r.ebitda);
      const eps        = pf(r.reportedEPS ?? r.eps);
      return {
        year:        r.fiscalDateEnding?.slice(0, 4) ?? '—',
        revenue,
        gross,
        opIncome,
        netIncome,
        ebitda,
        eps,
        grossMargin: gross  != null && revenue ? gross  / revenue : null,
        opMargin:    opIncome != null && revenue ? opIncome / revenue : null,
        netMargin:   netIncome != null && revenue ? netIncome / revenue : null,
      };
    });
  }, [incomeStatement]);

  if (!incomeStatement) return <Skeleton />;
  if (!reports.length)   return <Empty label="No income statement data" />;

  const years = reports.map((r) => r.year);
  const [r0, r1, r2] = reports; // newest, middle, oldest

  const row = (label, key, fmt, isSubRow = false, invert = false) => {
    const cells = reports.map((r, i) => ({
      value:   fmt(r[key]),
      prevRaw: reports[i + 1]?.[key],
      invert,
    }));
    return <DataRow key={label} label={label} cells={cells} isSubRow={isSubRow} />;
  };

  return (
    <DataTable years={years}>
      {/* Revenue block */}
      <GroupRow label="Revenue" />
      <DataRow
        label="Total Revenue"
        cells={reports.map((r, i) => ({
          value:   fmtBig(r.revenue),
          prevRaw: reports[i + 1]?.revenue,
        }))}
      />
      <DataRow
        label="Gross Profit"
        cells={reports.map((r, i) => ({
          value:   fmtBig(r.gross),
          prevRaw: reports[i + 1]?.gross,
        }))}
      />
      <DataRow
        label="Gross Margin"
        isSubRow
        cells={reports.map((r) => ({ value: fmtPct(r.grossMargin) }))}
      />

      {/* Operating block */}
      <GroupRow label="Operating Performance" />
      <DataRow
        label="Operating Income"
        cells={reports.map((r, i) => ({
          value:   fmtBig(r.opIncome),
          prevRaw: reports[i + 1]?.opIncome,
        }))}
      />
      <DataRow
        label="Operating Margin"
        isSubRow
        cells={reports.map((r) => ({ value: fmtPct(r.opMargin) }))}
      />
      {r0?.ebitda != null && (
        <DataRow
          label="EBITDA"
          cells={reports.map((r, i) => ({
            value:   fmtBig(r.ebitda),
            prevRaw: reports[i + 1]?.ebitda,
          }))}
        />
      )}

      {/* Net income block */}
      <GroupRow label="Bottom Line" />
      <DataRow
        label="Net Income"
        cells={reports.map((r, i) => ({
          value:   fmtBig(r.netIncome),
          prevRaw: reports[i + 1]?.netIncome,
        }))}
      />
      <DataRow
        label="Net Margin"
        isSubRow
        cells={reports.map((r) => ({ value: fmtPct(r.netMargin) }))}
      />
      <DataRow
        label="EPS (diluted)"
        labelNote="earnings per share"
        cells={reports.map((r, i) => ({
          value:   r.eps != null ? `$${r.eps.toFixed(2)}` : '—',
          prevRaw: reports[i + 1]?.eps,
        }))}
      />
    </DataTable>
  );
}

// ─── Balance Sheet Tab ────────────────────────────────────────────────────

function BalanceSheetTab({ balanceSheet, incomeStatement }) {
  const reports = useMemo(() => {
    return (balanceSheet?.annualReports ?? []).slice(0, 3).map((r) => ({
      year:        r.fiscalDateEnding?.slice(0, 4) ?? '—',
      totalAssets: pf(r.totalAssets),
      currAssets:  pf(r.totalCurrentAssets),
      cash:        pf(r.cashAndCashEquivalentsAtCarryingValue ?? r.cash),
      totalLiab:   pf(r.totalLiabilities ?? r.totalLiabilitiesAndShareholderEquity),
      currLiab:    pf(r.totalCurrentLiabilities),
      ltDebt:      pf(r.longTermDebt),
      equity:      pf(r.totalShareholderEquity),
    }));
  }, [balanceSheet]);

  const incomeReports = useMemo(() => {
    return (incomeStatement?.annualReports ?? []).slice(0, 3).map((r) => ({
      netIncome: pf(r.netIncome),
    }));
  }, [incomeStatement]);

  if (!balanceSheet) return <Skeleton />;
  if (!reports.length) return <Empty label="No balance sheet data" />;

  const years = reports.map((r) => r.year);

  // Computed ratios for most recent year
  const latest = reports[0];
  const latestIncome = incomeReports[0];
  const currentRatio = latest.currAssets != null && latest.currLiab
    ? latest.currAssets / latest.currLiab
    : null;
  const debtToEquity = latest.totalLiab != null && latest.equity
    ? latest.totalLiab / latest.equity
    : null;
  const ltDebtToEquity = latest.ltDebt != null && latest.equity && latest.equity > 0
    ? latest.ltDebt / latest.equity
    : null;
  const roe = latestIncome?.netIncome != null && latest.equity && latest.equity > 0
    ? (latestIncome.netIncome / latest.equity) * 100
    : null;

  return (
    <div className="space-y-5">
      <DataTable years={years}>
        {/* Assets */}
        <GroupRow label="Assets" />
        <DataRow label="Total Assets"     cells={reports.map((r, i) => ({ value: fmtBig(r.totalAssets), prevRaw: reports[i+1]?.totalAssets }))} />
        <DataRow label="Current Assets"   cells={reports.map((r, i) => ({ value: fmtBig(r.currAssets),  prevRaw: reports[i+1]?.currAssets  }))} isSubRow />
        <DataRow label="Cash & Equivalents" cells={reports.map((r, i) => ({ value: fmtBig(r.cash), prevRaw: reports[i+1]?.cash }))} isSubRow />

        {/* Liabilities */}
        <GroupRow label="Liabilities" />
        <DataRow label="Total Liabilities"     cells={reports.map((r, i) => ({ value: fmtBig(r.totalLiab), prevRaw: reports[i+1]?.totalLiab, invert: true }))} />
        <DataRow label="Current Liabilities"   cells={reports.map((r, i) => ({ value: fmtBig(r.currLiab),  prevRaw: reports[i+1]?.currLiab,  invert: true }))} isSubRow />
        <DataRow label="Long-Term Debt"        cells={reports.map((r, i) => ({ value: fmtBig(r.ltDebt),    prevRaw: reports[i+1]?.ltDebt,    invert: true }))} isSubRow />

        {/* Equity */}
        <GroupRow label="Equity" />
        <DataRow label="Shareholder Equity" cells={reports.map((r, i) => ({ value: fmtBig(r.equity), prevRaw: reports[i+1]?.equity }))} />
      </DataTable>

      {/* Calculated Ratios */}
      <div>
        <SectionTitle small>Calculated Ratios (most recent year)</SectionTitle>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <RatioCard
            label="Current Ratio"
            value={currentRatio}
            threshold={2}
            goodAbove
            note='Graham: ≥ 2.0 required (Intelligent Investor, Ch. 14)'
          />
          <RatioCard
            label="Debt / Equity"
            value={debtToEquity}
            threshold={1}
            goodAbove={false}
            note='Graham: total liabilities ≤ equity is defensive'
          />
          <RatioCard
            label="LT Debt / Equity"
            value={ltDebtToEquity}
            threshold={0.5}
            goodAbove={false}
            note='Long-term debt only; ≤ 0.5 = conservative structure'
          />
          <RatioCard
            label="Return on Equity"
            value={roe}
            threshold={15}
            goodAbove
            unit="%"
            note='Buffett rule: ≥ 15% signals durable competitive advantage'
          />
        </div>
      </div>
    </div>
  );
}

// ─── Cash Flow Tab ────────────────────────────────────────────────────────

function CashFlowTab({ cashFlow, overview }) {
  const reports = useMemo(() => {
    return (cashFlow?.annualReports ?? []).slice(0, 3).map((r) => {
      const opCF  = pf(r.operatingCashflow);
      const capex = pf(r.capitalExpenditures);
      // AV reports capex as positive; FCF = operating CF - capex
      const fcf   = opCF != null && capex != null ? opCF - Math.abs(capex) : null;
      return {
        year:    r.fiscalDateEnding?.slice(0, 4) ?? '—',
        opCF,
        capex:   capex != null ? Math.abs(capex) : null, // display as positive
        capexNeg: capex != null ? -Math.abs(capex) : null, // for FCF calculation
        fcf,
        financing: pf(r.cashflowFromFinancing),
        investing:  pf(r.cashflowFromInvestment),
        dividendsPaid: pf(r.dividendPayout),
      };
    });
  }, [cashFlow]);

  const mktCap = pf(overview?.MarketCapitalization);
  const latestFCF = reports[0]?.fcf;
  const fcfYield = latestFCF != null && mktCap ? (latestFCF / mktCap) * 100 : null;

  if (!cashFlow) return <Skeleton />;
  if (!reports.length) return <Empty label="No cash flow data" />;

  const years = reports.map((r) => r.year);

  return (
    <div className="space-y-5">
      <DataTable years={years}>
        <GroupRow label="Cash Flow from Operations" />
        <DataRow
          label="Operating Cash Flow"
          cells={reports.map((r, i) => ({
            value:   fmtBig(r.opCF),
            prevRaw: reports[i + 1]?.opCF,
          }))}
        />
        <DataRow
          label="Capital Expenditures"
          cells={reports.map((r, i) => ({
            value:   r.capex != null ? `(${fmtBig(r.capex)})` : '—',
            prevRaw: reports[i + 1]?.capex,
            invert:  true,
          }))}
          isSubRow
        />

        <GroupRow label="Free Cash Flow" />
        <DataRow
          label="Free Cash Flow"
          labelNote="Op CF − CapEx"
          cells={reports.map((r, i) => ({
            value:   fmtBig(r.fcf),
            prevRaw: reports[i + 1]?.fcf,
          }))}
        />

        <GroupRow label="Other Cash Flows" />
        <DataRow
          label="Investing Cash Flow"
          cells={reports.map((r, i) => ({
            value:   fmtBig(r.investing),
            prevRaw: reports[i + 1]?.investing,
          }))}
        />
        <DataRow
          label="Financing Cash Flow"
          cells={reports.map((r, i) => ({
            value:   fmtBig(r.financing),
            prevRaw: reports[i + 1]?.financing,
          }))}
        />
        {reports[0]?.dividendsPaid != null && (
          <DataRow
            label="Dividends Paid"
            cells={reports.map((r, i) => ({
              value:   r.dividendsPaid != null ? `(${fmtBig(Math.abs(r.dividendsPaid))})` : '—',
              prevRaw: reports[i + 1]?.dividendsPaid,
            }))}
            isSubRow
          />
        )}
      </DataTable>

      {/* FCF Yield + interpretation */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <RatioCard
          label="FCF Yield"
          value={fcfYield}
          threshold={5}
          goodAbove
          unit="%"
          note={mktCap ? 'FCF / Market Cap — value investors target ≥ 5%' : 'Needs market cap data'}
        />
        <RatioCard
          label="FCF (Latest)"
          value={latestFCF != null ? latestFCF / 1e9 : null}
          threshold={0}
          goodAbove
          unit="B"
          note="Positive FCF = self-funded growth (Graham & Dodd, Part III)"
        />
        {reports[0]?.opCF != null && reports[0]?.capex != null && (
          <RatioCard
            label="FCF Conversion"
            value={reports[0].opCF ? (reports[0].fcf / reports[0].opCF) * 100 : null}
            threshold={70}
            goodAbove
            unit="%"
            note="FCF / Operating CF — ≥70% indicates efficient capex"
          />
        )}
        {fcfYield == null && !mktCap && (
          <div className="bg-bg-secondary rounded-lg p-3 col-span-1">
            <p className="text-[9px] text-gray-600">FCF Yield requires market cap data from OVERVIEW endpoint</p>
          </div>
        )}
      </div>

      <p className="text-[10px] text-gray-600 italic">
        Graham &amp; Dodd (Security Analysis, Part III): strong, recurring operating cash flow is the primary
        indicator of earning power. Free cash flow is what remains for shareholders after maintaining the business.
      </p>
    </div>
  );
}

// ─── Skeleton + Empty states ──────────────────────────────────────────────

function Skeleton() {
  return (
    <div className="space-y-2 animate-pulse py-4">
      {[...Array(6)].map((_, i) => (
        <div key={i} className="h-8 bg-bg-secondary/60 rounded" style={{ opacity: 1 - i * 0.12 }} />
      ))}
    </div>
  );
}

function Empty({ label }) {
  return <p className="text-gray-500 text-sm py-8 text-center">{label}</p>;
}

function SectionTitle({ children, small = false }) {
  return (
    <p className={`${small ? 'text-[10px]' : 'text-xs'} text-gray-500 uppercase tracking-wider font-semibold mb-2`}>
      {children}
    </p>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────

const TABS = [
  { id: 'income',  label: 'Income Statement' },
  { id: 'balance', label: 'Balance Sheet' },
  { id: 'cashflow', label: 'Cash Flow' },
];

export default function FundamentalAnalysis({ data, loading, error }) {
  const [activeTab, setActiveTab] = useState('income');

  const { balanceSheet, incomeStatement, cashFlow, overview } = data ?? {};

  return (
    <div className="card space-y-5">
      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-200">Fundamental Analysis</h2>
        {loading && <span className="text-xs text-gray-500 animate-pulse">Loading financials…</span>}
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="p-3 rounded bg-accent-red/10 border border-accent-red/30 text-accent-red text-xs">
          {error}
        </div>
      )}

      {/* ── Key Metrics Card ── */}
      <KeyMetricsCard overview={overview} />

      {/* ── Tabs ── */}
      <div>
        {/* Tab bar */}
        <div className="flex gap-0 border-b border-gray-700">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 text-xs font-medium transition-colors border-b-2 -mb-px ${
                activeTab === tab.id
                  ? 'border-accent-blue text-accent-blue'
                  : 'border-transparent text-gray-500 hover:text-gray-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="pt-4">
          {activeTab === 'income'   && <IncomeTab    incomeStatement={incomeStatement} />}
          {activeTab === 'balance'  && <BalanceSheetTab balanceSheet={balanceSheet} incomeStatement={incomeStatement} />}
          {activeTab === 'cashflow' && <CashFlowTab  cashFlow={cashFlow} overview={overview} />}
        </div>
      </div>

      {/* ── Source note ── */}
      <p className="text-[9px] text-gray-700 border-t border-gray-700/40 pt-2">
        Prices: Yahoo Finance · Fundamentals: Alpha Vantage (cached 24 h) · Annual reports · YoY% = year-over-year change
      </p>
    </div>
  );
}
