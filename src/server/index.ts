import { existsSync } from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import { z } from 'zod';
import { CURATED_ACCOUNTS } from '../data/accounts.js';
import type { AccountBrief, AnalyzeResponse } from '../shared/types.js';
import { analyzeCompany } from './analyzer.js';
import { scrapeCompany, UnsafeUrlError } from './scraper.js';

const MAX_LIVE = 50;
const liveAccounts: AccountBrief[] = [];

const AnalyzeSchema = z.object({
  url: z.string().trim().min(1).max(2048),
  focusNote: z.string().max(2000).optional(),
});

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiEnabled: Boolean(process.env.ANTHROPIC_API_KEY),
    curatedCount: CURATED_ACCOUNTS.length,
    liveCount: liveAccounts.length,
  });
});

app.get('/api/accounts', (_req, res) => {
  res.json({ accounts: [...liveAccounts, ...CURATED_ACCOUNTS] });
});

app.post('/api/analyze', async (req, res) => {
  const parsed = AnalyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide { url: string, focusNote?: string }.' });
    return;
  }
  const started = Date.now();
  try {
    const scraped = await scrapeCompany(parsed.data.url);
    const { account, usedAi } = await analyzeCompany(scraped, parsed.data.focusNote);

    const existing = liveAccounts.findIndex((a) => a.domain === account.domain);
    if (existing >= 0) liveAccounts.splice(existing, 1);
    liveAccounts.unshift(account);
    liveAccounts.length = Math.min(liveAccounts.length, MAX_LIVE);

    const body: AnalyzeResponse = {
      account,
      meta: { pagesFetched: scraped.fetchedPages.length, usedAi, durationMs: Date.now() - started },
    };
    res.json(body);
  } catch (error) {
    if (error instanceof UnsafeUrlError) {
      res.status(400).json({ error: error.message });
      return;
    }
    console.error('[analyze] failed:', error);
    res.status(500).json({ error: 'Analysis failed.' });
  }
});

app.delete('/api/accounts/:id', (req, res) => {
  const index = liveAccounts.findIndex((a) => a.id === req.params.id);
  if (index < 0) {
    res.status(404).json({ error: 'Live account not found.' });
    return;
  }
  liveAccounts.splice(index, 1);
  res.json({ ok: true });
});

const webDist = path.resolve(process.cwd(), 'web/dist');
if (existsSync(webDist)) app.use(express.static(webDist));

app.use((req, res, next) => {
  if (req.path === '/api' || req.path.startsWith('/api/')) {
    res.status(404).json({ error: 'Not found.' });
    return;
  }
  const indexHtml = path.join(webDist, 'index.html');
  if ((req.method === 'GET' || req.method === 'HEAD') && existsSync(indexHtml)) {
    res.sendFile(indexHtml);
    return;
  }
  next();
});

const onError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const status = typeof error?.status === 'number' && error.status < 500 ? error.status : 500;
  if (status === 500) console.error('[server]', error);
  res.status(status).json({ error: status === 500 ? 'Internal server error.' : 'Invalid request body.' });
};
app.use(onError);

const port = Number(process.env.PORT) || 8080;
app.listen(port, '0.0.0.0', (error) => {
  if (error) throw error;
  console.log(`Context Gap Engine listening on http://0.0.0.0:${port}`);
});
