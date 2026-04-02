/**
 * News route — Yahoo Finance v1/finance/search (no API key, no rate limit).
 * Returns normalised headline objects. Sentiment is not available from
 * Yahoo Finance; we default to 'Neutral' / 0.0 score.
 */

const router = require('express').Router();
const axios  = require('axios');

const YF_SEARCH  = 'https://query1.finance.yahoo.com/v1/finance/search';
const YF_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
};

router.get('/:ticker', async (req, res) => {
  try {
    const { data } = await axios.get(YF_SEARCH, {
      headers: YF_HEADERS,
      params: {
        q:               req.params.ticker,
        newsCount:       20,
        enableFuzzyQuery: false,
        quotesCount:     0,
      },
    });

    const items = (data?.news ?? []).map((item) => ({
      title:     item.title,
      url:       item.link ?? item.url,
      source:    item.publisher,
      published: item.providerPublishTime
        ? new Date(item.providerPublishTime * 1000).toISOString()
        : null,
      sentiment: 'Neutral',
      score:     0,
    }));

    res.json(items);
  } catch (err) {
    console.error('[yahoo/news]', req.params.ticker, err.message);
    // Return empty array on error — news is non-critical
    res.json([]);
  }
});

module.exports = router;
