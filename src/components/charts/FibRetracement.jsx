import {
  ComposedChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer,
} from 'recharts';
import { useMemo } from 'react';
import { normalizePrices, shortDate } from '../../utils/normalizeAlphaVantage';

const FIB_LEVELS = [
  { ratio: 0,     label: '0%',     color: '#ef4444' },
  { ratio: 0.236, label: '23.6%',  color: '#f97316' },
  { ratio: 0.382, label: '38.2%',  color: '#eab308' },
  { ratio: 0.5,   label: '50%',    color: '#9ca3af' },
  { ratio: 0.618, label: '61.8%',  color: '#3b82f6' },
  { ratio: 0.786, label: '78.6%',  color: '#8b5cf6' },
  { ratio: 1,     label: '100%',   color: '#22c55e' },
];

function calcFibLevels(prices) {
  if (!prices.length) return [];
  const recent = prices.slice(-60); // last 60 bars for swing
  const high = Math.max(...recent.map((d) => d.high ?? d.close));
  const low  = Math.min(...recent.map((d) => d.low  ?? d.close));
  const range = high - low;
  return FIB_LEVELS.map(({ ratio, label, color }) => ({
    ratio,
    label,
    color,
    price: high - ratio * range,
  }));
}

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  return (
    <div className="bg-bg-card border border-gray-600 rounded p-2 text-xs">
      <p className="text-gray-400">{d?.date}</p>
      <p className="text-white">Close: ${d?.close?.toFixed(2)}</p>
    </div>
  );
};

export default function FibRetracement({ prices }) {
  const { chartData, fibLevels } = useMemo(() => {
    if (!prices) return { chartData: [], fibLevels: [] };
    const data = normalizePrices(prices);
    return {
      chartData: data,
      fibLevels: calcFibLevels(data),
    };
  }, [prices]);

  const ticks = chartData.filter((_, i) => i % 20 === 0).map((d) => d.date);

  if (!prices) {
    return (
      <div className="card h-64 flex items-center justify-center">
        <p className="text-gray-500 text-sm animate-pulse">Loading Fibonacci data…</p>
      </div>
    );
  }

  return (
    <div className="card">
      <h3 className="text-sm font-semibold text-gray-300 mb-3">Fibonacci Retracement</h3>
      <ResponsiveContainer width="100%" height={240}>
        <ComposedChart data={chartData} margin={{ top: 5, right: 60, left: 10, bottom: 5 }}>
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

          {/* Fibonacci horizontal levels */}
          {fibLevels.map(({ price, label, color }) => (
            <ReferenceLine
              key={label}
              y={price}
              stroke={color}
              strokeDasharray="5 4"
              strokeWidth={1}
              label={{
                value: `${label}  $${price.toFixed(2)}`,
                position: 'right',
                fill: color,
                fontSize: 9,
              }}
            />
          ))}

          {/* Price line */}
          <Line
            dataKey="close" stroke="#f0f6fc" dot={false} strokeWidth={1.5}
            name="Close" isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
      <p className="text-[10px] text-gray-500 mt-1">
        Levels computed from 60-day swing high/low. Key support zones at 38.2% and 61.8% (Murphy, Ch. 13).
      </p>

      {/* Legend table */}
      <div className="grid grid-cols-4 gap-1 mt-2">
        {fibLevels.map(({ label, price, color }) => (
          <div key={label} className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
            <span className="text-[9px] text-gray-400">{label} ${price.toFixed(1)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
