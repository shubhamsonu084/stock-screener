import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, Cell,
} from 'recharts';
import { useMemo } from 'react';
import {
  normalizePrices, normalizeSMA, normalizeEMA,
  mergeByDate, shortDate,
} from '../../utils/normalizeAlphaVantage';

// Custom candlestick bar: renders wick + body
function CandleBar(props) {
  const { x, y, width, height, payload } = props;
  if (!payload) return null;

  const { open, high, low, close } = payload;
  const bullish = close >= open;
  const color   = bullish ? '#3fb950' : '#f85149';

  // Map price to pixel using the bar's coordinate system
  // y/height refer to the min/max of the [low, high] range for this data point
  // We need to figure out the body coords separately
  // Recharts passes x, y (top of bar), height for the full bar (high-low range)
  const totalRange = high - low;
  if (totalRange === 0 || !isFinite(height) || height <= 0) return null;

  const priceToY = (price) => y + ((high - price) / totalRange) * height;

  const bodyTop    = priceToY(Math.max(open, close));
  const bodyBottom = priceToY(Math.min(open, close));
  const bodyHeight = Math.max(1, bodyBottom - bodyTop);
  const centerX    = x + width / 2;
  const bodyWidth  = Math.max(4, width * 0.6);
  const bodyX      = centerX - bodyWidth / 2;

  return (
    <g>
      {/* Upper wick */}
      <line x1={centerX} y1={y}        x2={centerX} y2={bodyTop}            stroke={color} strokeWidth={1} />
      {/* Lower wick */}
      <line x1={centerX} y1={bodyBottom} x2={centerX} y2={y + height}       stroke={color} strokeWidth={1} />
      {/* Body */}
      <rect
        x={bodyX} y={bodyTop}
        width={bodyWidth} height={bodyHeight}
        fill={bullish ? color : color}
        stroke={color}
        strokeWidth={0.5}
        fillOpacity={bullish ? 0.85 : 1}
      />
    </g>
  );
}

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  const bullish = d.close >= d.open;
  return (
    <div className="bg-bg-card border border-gray-600 rounded p-2 text-xs space-y-0.5">
      <p className="text-gray-400 mb-1">{d.date}</p>
      <p className={bullish ? 'text-accent-green' : 'text-accent-red'}>
        O {d.open?.toFixed(2)}  H {d.high?.toFixed(2)}  L {d.low?.toFixed(2)}  C {d.close?.toFixed(2)}
      </p>
      {d.sma50  && <p className="text-yellow-400">SMA50: {d.sma50.toFixed(2)}</p>}
      {d.sma200 && <p className="text-purple-400">SMA200: {d.sma200.toFixed(2)}</p>}
      {d.ema20  && <p className="text-blue-400">EMA20: {d.ema20.toFixed(2)}</p>}
    </div>
  );
};

export default function CandlestickChart({ ticker, prices, sma50, sma200, ema20 }) {
  const chartData = useMemo(() => {
    if (!prices) return [];
    const p   = normalizePrices(prices);
    const s50 = sma50  ? normalizeSMA(sma50).map((d) => ({ date: d.date, sma50: d.sma }))  : [];
    const s200= sma200 ? normalizeSMA(sma200).map((d) => ({ date: d.date, sma200: d.sma })) : [];
    const e20 = ema20  ? normalizeEMA(ema20).map((d) => ({ date: d.date, ema20: d.ema }))  : [];
    return mergeByDate(p, s50, s200, e20);
  }, [prices, sma50, sma200, ema20]);

  // For the bar chart, each bar spans [low, high] with open/close encoded in payload
  const barData = chartData.map((d) => ({
    ...d,
    range: [d.low, d.high], // recharts Bar uses this for stacked start/end
  }));

  const ticks = chartData
    .filter((_, i) => i % 20 === 0)
    .map((d) => d.date);

  if (!prices) {
    return (
      <div className="card h-72 flex items-center justify-center">
        <p className="text-gray-500 text-sm animate-pulse">Loading price data…</p>
      </div>
    );
  }

  return (
    <div className="card">
      <h3 className="text-sm font-semibold text-gray-300 mb-3">
        {ticker} — Price &amp; Moving Averages
      </h3>
      <ResponsiveContainer width="100%" height={280}>
        <ComposedChart data={barData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#2d333b" />
          <XAxis
            dataKey="date"
            ticks={ticks}
            tickFormatter={shortDate}
            tick={{ fill: '#6b7280', fontSize: 10 }}
            axisLine={{ stroke: '#374151' }}
          />
          <YAxis
            domain={['auto', 'auto']}
            tick={{ fill: '#6b7280', fontSize: 10 }}
            axisLine={{ stroke: '#374151' }}
            tickFormatter={(v) => `$${v.toFixed(0)}`}
            width={55}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend
            wrapperStyle={{ fontSize: 11, color: '#9ca3af' }}
            formatter={(val) => <span style={{ color: '#9ca3af' }}>{val}</span>}
          />

          {/* Candlestick bars — rendered as custom shape over [low, high] range */}
          <Bar
            dataKey="range"
            shape={<CandleBar />}
            isAnimationActive={false}
            legendType="none"
          >
            {barData.map((entry, i) => (
              <Cell key={i} fill={entry.close >= entry.open ? '#3fb950' : '#f85149'} />
            ))}
          </Bar>

          <Line dataKey="sma50"  stroke="#eab308" dot={false} strokeWidth={1.5} name="SMA 50"  isAnimationActive={false} />
          <Line dataKey="sma200" stroke="#a855f7" dot={false} strokeWidth={1.5} name="SMA 200" isAnimationActive={false} />
          <Line dataKey="ema20"  stroke="#38bdf8" dot={false} strokeWidth={1.5} name="EMA 20"  isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
