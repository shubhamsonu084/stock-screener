import {
  ComposedChart, Area, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { useMemo } from 'react';
import { normalizePrices, normalizeBBands, mergeByDate, shortDate } from '../../utils/normalizeAlphaVantage';

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  return (
    <div className="bg-bg-card border border-gray-600 rounded p-2 text-xs space-y-0.5">
      <p className="text-gray-400">{d.date}</p>
      {d.close  != null && <p className="text-white">Close: ${d.close.toFixed(2)}</p>}
      {d.upper  != null && <p className="text-blue-300">Upper: ${d.upper.toFixed(2)}</p>}
      {d.middle != null && <p className="text-gray-400">Middle: ${d.middle.toFixed(2)}</p>}
      {d.lower  != null && <p className="text-blue-300">Lower: ${d.lower.toFixed(2)}</p>}
      {d.upper != null && d.lower != null && (
        <p className="text-gray-500">Width: ${(d.upper - d.lower).toFixed(2)}</p>
      )}
    </div>
  );
};

export default function BollingerBands({ prices, bbands }) {
  const chartData = useMemo(() => {
    if (!prices || !bbands) return [];
    const p  = normalizePrices(prices).map((d) => ({ date: d.date, close: d.close }));
    const bb = normalizeBBands(bbands);
    return mergeByDate(p, bb);
  }, [prices, bbands]);

  const ticks = chartData.filter((_, i) => i % 20 === 0).map((d) => d.date);

  if (!prices || !bbands) {
    return (
      <div className="card h-64 flex items-center justify-center">
        <p className="text-gray-500 text-sm animate-pulse">Loading Bollinger Bands…</p>
      </div>
    );
  }

  // Recharts Area with two dataKeys renders a filled band between them.
  // We use upper as baseValue and lower as the secondary — achieved via
  // two overlapping areas with the band rendered by the gap.
  // Simpler: use a single Area for [lower, upper] range + close line.
  const bandData = chartData.map((d) => ({
    ...d,
    band: d.upper != null && d.lower != null ? [d.lower, d.upper] : null,
  }));

  return (
    <div className="card">
      <h3 className="text-sm font-semibold text-gray-300 mb-3">Bollinger Bands (20, 2)</h3>
      <ResponsiveContainer width="100%" height={240}>
        <ComposedChart data={bandData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
          <defs>
            <linearGradient id="bbGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor="#38bdf8" stopOpacity={0.15} />
              <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#2d333b" />
          <XAxis
            dataKey="date" ticks={ticks} tickFormatter={shortDate}
            tick={{ fill: '#6b7280', fontSize: 10 }} axisLine={{ stroke: '#374151' }}
          />
          <YAxis
            domain={['auto', 'auto']}
            tick={{ fill: '#6b7280', fontSize: 10 }} axisLine={{ stroke: '#374151' }}
            tickFormatter={(v) => `$${v.toFixed(0)}`} width={55}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ fontSize: 10, color: '#9ca3af' }} />

          {/* Upper band */}
          <Line dataKey="upper"  stroke="#93c5fd" dot={false} strokeWidth={1}   strokeDasharray="4 3" name="Upper"  isAnimationActive={false} />
          {/* Middle (SMA 20) */}
          <Line dataKey="middle" stroke="#6b7280" dot={false} strokeWidth={1}   strokeDasharray="4 3" name="Mid (SMA20)" isAnimationActive={false} />
          {/* Lower band */}
          <Line dataKey="lower"  stroke="#93c5fd" dot={false} strokeWidth={1}   strokeDasharray="4 3" name="Lower"  isAnimationActive={false} />
          {/* Price */}
          <Line dataKey="close"  stroke="#f0f6fc" dot={false} strokeWidth={1.5} name="Close"  isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
      <p className="text-[10px] text-gray-500 mt-1">
        Bands contract/expand with volatility. Price near upper band = overbought; near lower = oversold (Murphy, Ch. 22).
      </p>
    </div>
  );
}
