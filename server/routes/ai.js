const express   = require('express');
const Anthropic = require('@anthropic-ai/sdk');
const router    = express.Router();

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

router.post('/:ticker', async (req, res) => {
  const { ticker } = req.params;
  const { technicalSummary = 'N/A', fundamentals = {}, headlines = [] } = req.body;

  // Condense fundamentals to most recent annual report values
  const bs = fundamentals?.balanceSheet?.annualReports?.[0] ?? {};
  const is = fundamentals?.incomeStatement?.annualReports?.[0] ?? {};
  const cf = fundamentals?.cashFlow?.annualReports?.[0] ?? {};

  const fmt = (v) => {
    const n = parseFloat(v);
    if (isNaN(n)) return 'N/A';
    if (Math.abs(n) >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
    if (Math.abs(n) >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
    return `$${n.toFixed(0)}`;
  };

  const fundamentalSummary = `
Fiscal Year: ${is.fiscalDateEnding ?? 'N/A'}
Revenue: ${fmt(is.totalRevenue)}  |  Gross Profit: ${fmt(is.grossProfit)}  |  Net Income: ${fmt(is.netIncome)}
EPS: ${is.reportedEPS ?? 'N/A'}  |  Operating Income: ${fmt(is.operatingIncome)}
Total Assets: ${fmt(bs.totalAssets)}  |  Total Liabilities: ${fmt(bs.totalLiabilities ?? bs.totalLiabilitiesAndShareholderEquity)}
Shareholder Equity: ${fmt(bs.totalShareholderEquity)}  |  Long-Term Debt: ${fmt(bs.longTermDebt)}
Operating Cash Flow: ${fmt(cf.operatingCashflow)}  |  CapEx: ${fmt(cf.capitalExpenditures)}  |  Free CF: ${fmt(parseFloat(cf.operatingCashflow) - Math.abs(parseFloat(cf.capitalExpenditures)))}
`.trim();

  const headlineSummary = headlines
    .slice(0, 12)
    .map((h) => `- [${h.sentiment ?? 'Neutral'}] ${h.title}`)
    .join('\n') || 'No recent headlines available.';

  const prompt = `
You are a professional securities analyst with deep expertise in fundamental and technical analysis.
Analyze the following data for ${ticker} and provide a comprehensive investment assessment.

## Technical Indicators (calculated from daily price data)
${technicalSummary}

## Fundamental Data (most recent annual report)
${fundamentalSummary}

## Recent News Sentiment
${headlineSummary}

Based on this data, provide:
1. A 12-month target price (fair value estimate)
2. A recommended buy price incorporating an appropriate margin of safety
3. A recommended sell / take-profit price

Your reasoning MUST explicitly cite the following works where relevant:
- "Security Analysis" by Graham & Dodd — intrinsic value, earnings power value, net asset value, debt analysis
- "The Intelligent Investor" by Benjamin Graham — margin of safety, P/E criteria, defensive stock checklist, Mr. Market
- "Technical Analysis of the Financial Markets" by John Murphy — trend analysis, moving average signals, RSI/MACD interpretation, Bollinger Band squeeze

Structure the reasoning in three paragraphs: (1) technical assessment, (2) fundamental assessment, (3) synthesis and price targets.

Respond in this EXACT JSON format with no markdown fences, no trailing commas — pure JSON only:
{
  "targetPrice": <number>,
  "buyPrice": <number>,
  "sellPrice": <number>,
  "reasoning": "<three-paragraph string with specific book citations>"
}
`.trim();

  try {
    const message = await client.messages.create({
      model:      'claude-sonnet-4-20250514',
      max_tokens: 1500,
      messages:   [{ role: 'user', content: prompt }],
    });

    const raw  = message.content[0].text.trim();
    const json = raw.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim();
    res.json(JSON.parse(json));
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

module.exports = router;
