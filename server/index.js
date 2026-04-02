require('dotenv').config({ path: './.env' });
const express = require('express');
const cors    = require('cors');

const stocksRouter = require('./routes/stocks');
const newsRouter   = require('./routes/news');
const aiRouter     = require('./routes/ai');

const app = express();
app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());

app.use('/api/stocks',       stocksRouter);
app.use('/api/fundamentals', stocksRouter); // same router handles both
app.use('/api/news',         newsRouter);
app.use('/api/analyze',      aiRouter);

app.get('/health', (_req, res) => res.json({ ok: true }));

const PORT = process.env.SERVER_PORT || process.env.PORT || 5001;
app.listen(PORT, () => console.log(`API server running on http://localhost:${PORT}`));
