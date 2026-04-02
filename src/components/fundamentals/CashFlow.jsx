import { useMemo, useState } from 'react';
import { fmtBig } from '../../utils/normalizeAlphaVantage';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceLine, ResponsiveContainer, Cell,
} from 'recharts';

function parseReports(data, type) {
  return (data?.[type] ?? []).slice(0, 6).map((r) => {
    const operatingCF  = parseFloat(r.operatingCashflow);
    const investingCF  = parseFloat(r.cashflowFromInvestment);
    const financingCF  = parseFloat(r.cashflowFromFinancing);
    const capex        = parseFloat(r.capitalExpenditures ?? 0);
    const freeCF       = operatingCF - Math.abs(capex);
    return {
      date:        r.fiscalDateEnding?.slice(0, 7),
      operatingCF,
      investingCF,
      financingCF,
      capex:       -Math.abs(capex), // show as negative
      freeCF,
    };
  }).reverse(); // oldest first for chart
}

const CFTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  return (
    <div className="bg-bg-card border border-gray-600 rounded p-2 text-xs space-y-0.5">
      <p className="text-gray-400">{d?.date}</p>
      <p className="text-accent-green">Operating: {fmtBig(d?.operatingCF)}</p>
      <p className="text-accent-red">Investing: {fmtBig(d?.investingCF)}</p>
      <p className="text-accent-yellow">Financing: {fmtBig(d?.financingCF)}</p>
      <p className="text-accent-blue">Free CF: {fmtBig(d?.freeCF)}</p>
    </div>
  );
};

function Row({ label, values, colorFn }) {
  return (
    <tr>
      <td className="py-1.5 pr-4 text-xs text-gray-400 font-medium whitespace-nowrap">{label}</td>
      {values.map((v, i) => (
        <td key={i} className={`py-1.5 px-2 text-xs text-right tabular-nums ${colorFn ? colorFn(v) : 'text-gray-200'}`}>
          {fmtBig(v)}
        </td>
      ))}
    </tr>
  );
}

const posNeg = (v) => (v >= 0 ? 'text-accent-green' : 'text-accent-red');

export default function CashFlow({ data }) {
  const [mode, setMode] = useState('annual');

  const reports = useMemo(
    () => parseReports(data, mode === 'annual' ? 'annualReports' : 'quarterlyReports'),
    [data, mode]
  );

  const tableReports = [...reports].reverse(); // newest first for table

  if (!data) {
    return (
      <div className="card">
        <h3 className="text-sm font-semibold text-gray-300 mb-3">Cash Flow</h3>
        <p className="text-gray-500 text-xs animate-pulse">Loading…</p>
      </div>
    );
  }

  const dates = tableReports.map((r) => r.date ?? '—');

  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-300">Cash Flow</h3>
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

      {/* Bar chart: Operating CF + Free CF */}
      <ResponsiveContainer width="100%" height={140}>
        <BarChart data={reports} margin={{ top: 0, right: 5, left: 5, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#2d333b" />
          <XAxis dataKey="date" tick={{ fill: '#6b7280', fontSize: 9 }} axisLine={{ stroke: '#374151' }} />
          <YAxis tick={{ fill: '#6b7280', fontSize: 9 }} tickFormatter={(v) => `${(v / 1e9).toFixed(0)}B`} width={32} />
          <Tooltip content={<CFTooltip />} />
          <ReferenceLine y={0} stroke="#374151" />
          <Bar dataKey="operatingCF" name="Operating CF" isAnimationActive={false}>
            {reports.map((r, i) => (
              <Cell key={i} fill={r.operatingCF >= 0 ? '#3fb950' : '#f85149'} />
            ))}
          </Bar>
          <Bar dataKey="freeCF" name="Free CF" isAnimationActive={false}>
            {reports.map((r, i) => (
              <Cell key={i} fill={r.freeCF >= 0 ? '#38bdf8' : '#f97316'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      {/* Table */}
      <table className="w-full overflow-x-auto">
        <thead>
          <tr>
            <th className="text-left text-[10px] text-gray-500 font-normal pb-1">Item</th>
            {dates.map((d, i) => (
              <th key={i} className="text-right text-[10px] text-gray-500 font-normal pb-1 px-2">{d}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-700/30">
          <Row label="Operating CF"  values={tableReports.map((r) => r.operatingCF)} colorFn={posNeg} />
          <Row label="Investing CF"  values={tableReports.map((r) => r.investingCF)} colorFn={posNeg} />
          <Row label="Financing CF"  values={tableReports.map((r) => r.financingCF)} colorFn={posNeg} />
          <Row label="CapEx"         values={tableReports.map((r) => r.capex)}        colorFn={posNeg} />
          <Row label="Free Cash Flow"values={tableReports.map((r) => r.freeCF)}       colorFn={posNeg} />
        </tbody>
      </table>

      <p className="text-[10px] text-gray-600 italic">
        Graham & Dodd: Strong recurring operating cash flow is the primary indicator of earning power
        (Security Analysis, Part III).
      </p>
    </div>
  );
}
