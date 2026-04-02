# Stock Market Dashboard

A professional, real-time stock market dashboard built with React, Lightweight Charts, and Claude AI.

## Features

- **Live price data** — OHLCV candlestick chart with 1M / 3M / 6M / 1Y timeframes
- **Technical indicators** — SMA 50/200, EMA 20, Bollinger Bands, RSI, MACD, Fibonacci retracements
- **Fundamental analysis** — Income Statement, Balance Sheet, Cash Flow with 3-year YoY comparisons
- **Key metrics** — P/E, P/B, EV/EBITDA, ROE, FCF Yield, Current Ratio, Debt/Equity
- **AI-powered analysis** — Claude synthesizes technicals, fundamentals, and news into a structured buy/sell recommendation with conviction rating, price targets, buy/sell zones, and risk factors
- **News sentiment** — Alpha Vantage news feed with sentiment scoring, scrolling ticker banner
- **20 large-cap stocks** — AAPL, MSFT, NVDA, GOOGL, AMZN, META, TSLA, BRK.B, LLY, JPM, V, UNH, XOM, MA, JNJ, PG, HD, MRK, AVGO, ABBV
- **Auto-refresh** — data refreshes every 60 seconds in the background

## Tech Stack

| Layer       | Technology                              |
|-------------|-----------------------------------------|
| Frontend    | React 19 (Create React App)             |
| Charts      | Lightweight Charts v5 (TradingView)     |
| Styling     | Tailwind CSS v3 (dark finance theme)    |
| Fundamental | Recharts (bar/line charts in tables)    |
| AI          | Anthropic Claude claude-sonnet-4-20250514 SDK   |
| Backend     | Express.js (API proxy, port 5001)       |
| Data        | Alpha Vantage REST API                  |

## API Keys Required

### 1. Alpha Vantage (market data)

Used for: stock prices, fundamentals (income statement, balance sheet, cash flow, company overview), and news sentiment.

- **Get your free key**: [alphavantage.co/support/#api-key](https://www.alphavantage.co/support/#api-key)
- Free tier: **25 requests/day**, 5 requests/minute
- Premium plans available for higher limits

Add to `.env`:
```
ALPHA_VANTAGE_API_KEY=your_key_here
```

### 2. Anthropic Claude API (AI analysis)

Used for: the AI-Powered Analysis panel — synthesizes price action, fundamentals, and news into a structured equity report.

- **Get your key**: [console.anthropic.com](https://console.anthropic.com/)
- Requires a paid Anthropic account (usage-based billing)
- The dashboard calls the API **directly from the browser** (personal use only)

Add to `.env`:
```
ANTHROPIC_API_KEY=your_key_here
REACT_APP_CLAUDE_API_KEY=your_key_here   # same value — REACT_APP_ prefix exposes it to the browser bundle
```

> **Security note**: `REACT_APP_CLAUDE_API_KEY` is bundled into the compiled JavaScript and visible to anyone who inspects the source. This is acceptable for a personal dashboard. For a public deployment, route the AI call through the Express backend (`server/routes/ai.js` already has this wired up — just remove `dangerouslyAllowBrowser` from `AIAnalysis.jsx` and switch to the `/api/analyze` endpoint).

## Setup

```bash
# 1. Clone and install
npm install

# 2. Copy environment template and fill in your API keys
cp .env.example .env
# Edit .env with your keys

# 3. Start both the React dev server (port 3000) and Express proxy (port 5001)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Available Scripts

| Script          | Description                                   |
|-----------------|-----------------------------------------------|
| `npm run dev`   | Start React + Express together (recommended)  |
| `npm start`     | React dev server only (port 3000)             |
| `npm run server`| Express proxy only (port 5001)                |
| `npm run build` | Production build                              |

## Project Structure

```
src/
├── components/
│   ├── ai/            AIAnalysis.jsx          — Claude integration
│   ├── charts/        TechnicalChart.jsx      — Lightweight Charts v5
│   ├── fundamentals/  FundamentalAnalysis.jsx — tabbed financial tables
│   ├── ErrorBoundary.jsx                      — error handling + retry cards
│   ├── SkeletonLoader.jsx                     — loading skeletons
│   ├── NewsTicker.jsx                         — scrolling headline banner
│   └── StockSelector.jsx                      — sidebar with price badges
├── hooks/
│   ├── useStockData.js     — price data with auto-refresh + retry
│   ├── useFundamentals.js  — 4 fundamental endpoints in parallel
│   └── useNews.js          — news sentiment feed
├── utils/
│   ├── indicators.js            — SMA, EMA, BB, RSI, MACD, Fibonacci
│   └── normalizeAlphaVantage.js — normalize raw API responses
├── services/api.js        — Axios client with rate-limit detection
├── constants/stocks.js    — list of 20 tracked tickers
└── App.js                 — root layout (30/70 sidebar + main)

server/
├── routes/
│   ├── stocks.js      — /api/stocks proxy (daily OHLCV, indicators)
│   ├── ai.js          — /api/analyze proxy (Claude via server-side key)
│   └── news.js        — /api/news proxy (Alpha Vantage NEWS_SENTIMENT)
└── index.js           — Express server
```

## Rate Limit Handling

Alpha Vantage's free tier (25 requests/day) is enforced server-side. When the limit is hit, Alpha Vantage returns HTTP 200 with a `"Note"` or `"Information"` key instead of data. The Axios interceptor in `services/api.js` detects this and surfaces a clear error with a **Retry** button and a link to upgrade.
