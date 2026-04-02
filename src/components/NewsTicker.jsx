import { useEffect, useRef, useState } from 'react';

const SENTIMENT_COLOR = {
  Bullish:         'text-accent-green',
  'Somewhat-Bullish': 'text-green-400',
  Neutral:         'text-gray-400',
  'Somewhat-Bearish': 'text-orange-400',
  Bearish:         'text-accent-red',
};

export default function NewsTicker({ headlines = [] }) {
  const trackRef = useRef(null);
  const [animationDuration, setAnimationDuration] = useState(60);

  // Re-calculate scroll speed whenever headlines change
  useEffect(() => {
    if (trackRef.current) {
      const width = trackRef.current.scrollWidth;
      // ~80px per second feels natural
      setAnimationDuration(Math.max(20, width / 80));
    }
  }, [headlines]);

  if (headlines.length === 0) {
    return (
      <div className="bg-bg-secondary border-b border-gray-700 h-9 flex items-center px-4">
        <span className="text-xs text-gray-500 animate-pulse">Loading market news…</span>
      </div>
    );
  }

  // Duplicate items so the scroll loops seamlessly
  const items = [...headlines, ...headlines];

  return (
    <div className="bg-bg-secondary border-b border-gray-700 h-9 flex items-center overflow-hidden select-none">
      {/* Static label */}
      <div className="shrink-0 flex items-center gap-2 px-3 border-r border-gray-700 h-full">
        <span className="text-[10px] font-bold text-accent-yellow tracking-widest uppercase">
          Live
        </span>
        <span className="w-1.5 h-1.5 rounded-full bg-accent-green animate-pulse" />
      </div>

      {/* Scrolling track */}
      <div className="flex-1 overflow-hidden relative">
        <div
          ref={trackRef}
          className="flex gap-0 whitespace-nowrap"
          style={{
            animation: `ticker-scroll ${animationDuration}s linear infinite`,
          }}
        >
          {items.map((h, i) => (
            <span key={i} className="inline-flex items-center gap-2 px-6 text-sm">
              <span className={`text-[10px] font-semibold uppercase tracking-wide ${SENTIMENT_COLOR[h.sentiment] ?? 'text-gray-400'}`}>
                {h.sentiment ?? ''}
              </span>
              <span className="text-gray-300">{h.title}</span>
              <span className="text-gray-600">·</span>
            </span>
          ))}
        </div>
      </div>

      <style>{`
        @keyframes ticker-scroll {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  );
}
