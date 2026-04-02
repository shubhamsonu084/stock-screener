import { useMemo, useState } from 'react';
import { fmtBig } from '../../utils/normalizeAlphaVantage';

function parseReports(data, type) {
  return (data?.[type] ?? []).slice(0, 4).map((r) => ({
    date:         r.fiscalDateEnding,
    totalAssets:  parseFloat(r.totalAssets),
    totalLiab:    parseFloat(r.totalLiabilities ?? r.totalLiabilitiesAndShareholderEquity),
    equity:       parseFloat(r.totalShareholderEquity),
    currentAssets:parseFloat(r.totalCurrentAssets),
    currentLiab:  parseFloat(r.totalCurrentLiabilities),
    cash:         parseFloat(r.cashAndCashEquivalentsAtCarryingValue ?? r.cash),
    longTermDebt: parseFloat(r.longTermDebt ?? 0),
  }));
}

function Row({ label, values, highlight }) {
  return (
    <tr className={highlight ? 'bg-bg-secondary/40' : ''}>
      <td className="py-1.5 pr-4 text-xs text-gray-400 font-medium whitespace-nowrap">{label}</td>
      {values.map((v, i) => (
        <td key={i} className="py-1.5 px-2 text-xs text-right text-gray-200 tabular-nums">
          {fmtBig(v)}
        </td>
      ))}
    </tr>
  );
}

export default function BalanceSheet({ data }) {
  const [mode, setMode] = useState('annual');

  const reports = useMemo(
    () => parseReports(data, mode === 'annual' ? 'annualReports' : 'quarterlyReports'),
    [data, mode]
  );

  if (!data) {
    return (
      <div className="card">
        <h3 className="text-sm font-semibold text-gray-300 mb-3">Balance Sheet</h3>
        <p className="text-gray-500 text-xs animate-pulse">Loading…</p>
      </div>
    );
  }

  const dates = reports.map((r) => r.date?.slice(0, 7) ?? '—');

  return (
    <div className="card overflow-x-auto">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-300">Balance Sheet</h3>
        <div className="flex text-[10px] rounded overflow-hidden border border-gray-600">
          {['annual', 'quarterly'].map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-2 py-0.5 capitalize transition-colors ${mode === m ? 'bg-accent-blue text-white' : 'text-gray-400 hover:bg-gray-700'}`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <table className="w-full">
        <thead>
          <tr>
            <th className="text-left text-[10px] text-gray-500 font-normal pb-2">Item</th>
            {dates.map((d, i) => (
              <th key={i} className="text-right text-[10px] text-gray-500 font-normal pb-2 px-2">{d}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-700/30">
          <Row label="Total Assets"       values={reports.map((r) => r.totalAssets)}   highlight />
          <Row label="Current Assets"     values={reports.map((r) => r.currentAssets)} />
          <Row label="Cash & Equiv."      values={reports.map((r) => r.cash)} />
          <Row label="Total Liabilities"  values={reports.map((r) => r.totalLiab)}     highlight />
          <Row label="Current Liabilities"values={reports.map((r) => r.currentLiab)} />
          <Row label="Long-Term Debt"     values={reports.map((r) => r.longTermDebt)} />
          <Row label="Shareholder Equity" values={reports.map((r) => r.equity)}        highlight />
        </tbody>
      </table>

      {/* Graham Current Ratio check */}
      {reports[0] && (
        <div className="mt-3 pt-2 border-t border-gray-700/40">
          {reports.slice(0, 2).map((r, i) => {
            const cr = r.currentAssets / r.currentLiab;
            const ok = cr >= 2;
            return (
              <p key={i} className="text-[10px] text-gray-500">
                {r.date?.slice(0, 7)} Current Ratio:{' '}
                <span className={ok ? 'text-accent-green' : 'text-accent-yellow'}>
                  {isFinite(cr) ? cr.toFixed(2) : '—'} {ok ? '✓' : '⚠ <2.0'}
                </span>
              </p>
            );
          })}
          <p className="text-[10px] text-gray-600 mt-1 italic">
            Graham's defensive rule: Current Ratio ≥ 2.0 (The Intelligent Investor, Ch. 14)
          </p>
        </div>
      )}
    </div>
  );
}
