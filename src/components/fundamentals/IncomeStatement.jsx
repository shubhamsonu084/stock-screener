import { useMemo, useState } from 'react';
import { fmtBig, fmtPct } from '../../utils/normalizeAlphaVantage';

function parseReports(data, type) {
  return (data?.[type] ?? []).slice(0, 4).map((r) => {
    const revenue      = parseFloat(r.totalRevenue);
    const grossProfit  = parseFloat(r.grossProfit);
    const opIncome     = parseFloat(r.operatingIncome);
    const netIncome    = parseFloat(r.netIncome);
    const ebitda       = parseFloat(r.ebitda ?? 0);
    const eps          = parseFloat(r.reportedEPS ?? r.eps ?? 0);
    return {
      date:         r.fiscalDateEnding,
      revenue,
      grossProfit,
      opIncome,
      netIncome,
      ebitda,
      eps,
      grossMargin:  grossProfit / revenue,
      opMargin:     opIncome   / revenue,
      netMargin:    netIncome  / revenue,
    };
  });
}

function Row({ label, values, isMargin, highlight }) {
  return (
    <tr className={highlight ? 'bg-bg-secondary/40' : ''}>
      <td className="py-1.5 pr-4 text-xs text-gray-400 font-medium whitespace-nowrap">{label}</td>
      {values.map((v, i) => (
        <td key={i} className={`py-1.5 px-2 text-xs text-right tabular-nums ${
          isMargin
            ? v >= 0.2 ? 'text-accent-green' : v >= 0.1 ? 'text-accent-yellow' : 'text-accent-red'
            : v < 0   ? 'text-accent-red' : 'text-gray-200'
        }`}>
          {isMargin ? fmtPct(v) : fmtBig(v)}
        </td>
      ))}
    </tr>
  );
}

export default function IncomeStatement({ data }) {
  const [mode, setMode] = useState('annual');

  const reports = useMemo(
    () => parseReports(data, mode === 'annual' ? 'annualReports' : 'quarterlyReports'),
    [data, mode]
  );

  if (!data) {
    return (
      <div className="card">
        <h3 className="text-sm font-semibold text-gray-300 mb-3">Income Statement</h3>
        <p className="text-gray-500 text-xs animate-pulse">Loading…</p>
      </div>
    );
  }

  const dates = reports.map((r) => r.date?.slice(0, 7) ?? '—');

  return (
    <div className="card overflow-x-auto">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-300">Income Statement</h3>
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
          <Row label="Revenue"       values={reports.map((r) => r.revenue)}     highlight />
          <Row label="Gross Profit"  values={reports.map((r) => r.grossProfit)} />
          <Row label="Gross Margin"  values={reports.map((r) => r.grossMargin)} isMargin />
          <Row label="Op. Income"    values={reports.map((r) => r.opIncome)}    highlight />
          <Row label="Op. Margin"    values={reports.map((r) => r.opMargin)}    isMargin />
          <Row label="Net Income"    values={reports.map((r) => r.netIncome)}   highlight />
          <Row label="Net Margin"    values={reports.map((r) => r.netMargin)}   isMargin />
          <Row label="EBITDA"        values={reports.map((r) => r.ebitda)} />
          <Row label="EPS"           values={reports.map((r) => r.eps)} />
        </tbody>
      </table>

      <div className="mt-3 pt-2 border-t border-gray-700/40">
        <p className="text-[10px] text-gray-600 italic">
          Graham: Look for ≥10 years of consistent earnings. Net margin ≥15% indicates durable competitive advantage
          (Security Analysis, Part IV).
        </p>
      </div>
    </div>
  );
}
