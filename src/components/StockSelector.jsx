import { useState } from 'react';
import { TOP_20_STOCKS } from '../constants/stocks';

// priceCache: { [ticker]: { price: number, change: number, pct: number } }
export default function StockSelector({ selectedTicker, onChange, priceCache = {} }) {
  const [search, setSearch] = useState('');

  const filtered = TOP_20_STOCKS.filter(
    ({ ticker, name }) =>
      ticker.toLowerCase().includes(search.toLowerCase()) ||
      name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full">
      {/* Search */}
      <div className="px-3 py-2 border-b border-gray-700/60">
        <input
          type="text"
          placeholder="Search…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-bg-primary border border-gray-700 text-gray-200 text-xs rounded px-2.5 py-1.5
                     placeholder-gray-600 focus:outline-none focus:border-accent-blue"
        />
      </div>

      {/* Stock list */}
      <ul className="flex-1 overflow-y-auto py-1">
        {filtered.map(({ ticker, name }) => {
          const isSelected = ticker === selectedTicker;
          const info       = priceCache[ticker];
          const positive   = info?.pct >= 0;

          return (
            <li key={ticker}>
              <button
                onClick={() => onChange(ticker)}
                className={`
                  w-full text-left px-3 py-2.5 transition-colors flex items-center justify-between gap-2
                  ${isSelected
                    ? 'bg-accent-blue/15 border-l-2 border-accent-blue'
                    : 'border-l-2 border-transparent hover:bg-bg-card'}
                `}
              >
                {/* Left: ticker + name */}
                <div className="min-w-0">
                  <p className={`text-xs font-bold leading-tight ${isSelected ? 'text-accent-blue' : 'text-gray-200'}`}>
                    {ticker}
                  </p>
                  <p className="text-[10px] text-gray-500 truncate leading-tight mt-0.5">
                    {name}
                  </p>
                </div>

                {/* Right: price badge */}
                {info ? (
                  <div className="text-right shrink-0">
                    <p className="text-xs font-semibold text-gray-200 tabular-nums">
                      ${info.price.toFixed(2)}
                    </p>
                    <p className={`text-[10px] font-medium tabular-nums ${positive ? 'text-accent-green' : 'text-accent-red'}`}>
                      {positive ? '▲' : '▼'} {Math.abs(info.pct).toFixed(2)}%
                    </p>
                  </div>
                ) : (
                  <div className="text-right shrink-0">
                    <p className="text-[10px] text-gray-600">—</p>
                  </div>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {/* Footer note */}
      <div className="px-3 py-2 border-t border-gray-700/60">
        <p className="text-[9px] text-gray-600">
          Prices populate as you select stocks
        </p>
      </div>
    </div>
  );
}
