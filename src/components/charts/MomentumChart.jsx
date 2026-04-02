import {
  ComposedChart, LineChart, Line, Bar, Cell, XAxis, YAxis,
  CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer, Legend,
} from 'recharts';
import { useMemo } from 'react';
import { normalizeRSI, normalizeMACD, mergeByDate, shortDate } from '../../utils/normalizeAlphaVantage';

const RSITooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  const rsi = d?.rsi;
  const color = rsi > 70 ? '#f85149' : rsi < 30 ? '#3fb950' : '#9ca3af';
  return (
    <div className="bg-bg-card border border-gray-600 rounded p-2 text-xs">
      <p className="text-gray-400">{d?.date}</p>
      <p style={{ color }}>RSI: {rsi?.toFixed(1)}</p>
    </div>
  );
};

const MACDTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  return (
    <div className="bg-bg-card border border-gray-600 rounded p-2 text-xs space-y-0.5">
      <p className="text-gray-400">{d?.date}</p>
      <p className="text-accent-blue">MACD: {d?.macd?.toFixed(3)}</p>
      <p className="text-orange-400">Signal: {d?.signal?.toFixed(3)}</p>
      <p className={d?.hist >= 0 ? 'text-accent-green' : 'text-accent-red'}>
        Hist: {d?.hist?.toFixed(3)}
      </p>
    </div>
  );
};

export default function MomentumChart({ rsi, macd }) {
  const rsiData = useMemo(() => (rsi ? normalizeRSI(rsi) : []), [rsi]);
  const macdData = useMemo(() => (macd ? normalizeMACD(macd) : []), [macd]);

  const rsiTicks  = rsiData.filter((_, i) => i % 20 === 0).map((d) => d.date);
  const macdTicks = macdData.filter((_, i) => i % 20 === 0).map((d) => d.date);

  if (!rsi && !macd) {
    return (
      <div className="card h-64 flex items-center justify-center">
        <p className="text-gray-500 text-sm animate-pulse">Loading momentum data…</p>
      </div>
    );
  }

  return (
    <div className="card space-y-4">
      {/* ── RSI ── */}
      <div>
        <h3 className="text-sm font-semibold text-gray-300 mb-2">RSI (14)</h3>
        <ResponsiveContainer width="100%" height={120}>
          <LineChart data={rsiData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2d333b" />
            <XAxis
              dataKey="date" ticks={rsiTicks} tickFormatter={shortDate}
              tick={{ fill: '#6b7280', fontSize: 9 }} axisLine={{ stroke: '#374151' }}
            />
            <YAxis
              domain={[0, 100]} ticks={[0, 30, 50, 70, 100]}
              tick={{ fill: '#6b7280', fontSize: 9 }} axisLine={{ stroke: '#374151' }} width={28}
            />
            <Tooltip content={<RSITooltip />} />
            {/* Overbought / Oversold zones */}
            <ReferenceLine y={70} stroke="#f85149" strokeDasharray="4 4" strokeWidth={1} />
            <ReferenceLine y={30} stroke="#3fb950" strokeDasharray="4 4" strokeWidth={1} />
            <ReferenceLine y={50} stroke="#374151" strokeDasharray="2 6" strokeWidth={1} />
            <Line
              dataKey="rsi" stroke="#58a6ff" dot={false} strokeWidth={1.5}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
        <div className="flex gap-4 mt-1">
          <span className="text-[10px] text-accent-red">— Overbought (70)</span>
          <span className="text-[10px] text-accent-green">— Oversold (30)</span>
        </div>
      </div>

      {/* ── MACD ── */}
      <div>
        <h3 className="text-sm font-semibold text-gray-300 mb-2">MACD (12, 26, 9)</h3>
        <ResponsiveContainer width="100%" height={140}>
          <ComposedChart data={macdData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2d333b" />
            <XAxis
              dataKey="date" ticks={macdTicks} tickFormatter={shortDate}
              tick={{ fill: '#6b7280', fontSize: 9 }} axisLine={{ stroke: '#374151' }}
            />
            <YAxis
              tick={{ fill: '#6b7280', fontSize: 9 }} axisLine={{ stroke: '#374151' }} width={40}
              tickFormatter={(v) => v.toFixed(1)}
            />
            <Tooltip content={<MACDTooltip />} />
            <ReferenceLine y={0} stroke="#374151" strokeWidth={1} />
            {/* Histogram */}
            <Bar dataKey="hist" isAnimationActive={false} name="Histogram">
              {macdData.map((entry, i) => (
                <Cell key={i} fill={entry.hist >= 0 ? '#3fb95066' : '#f8514966'} />
              ))}
            </Bar>
            <Line dataKey="macd"   stroke="#58a6ff"  dot={false} strokeWidth={1.5} name="MACD"   isAnimationActive={false} />
            <Line dataKey="signal" stroke="#f97316"  dot={false} strokeWidth={1.5} name="Signal" isAnimationActive={false} />
            <Legend wrapperStyle={{ fontSize: 10, color: '#9ca3af' }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
