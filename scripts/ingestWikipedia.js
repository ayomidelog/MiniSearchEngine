'use strict';

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const axios = require('axios');

const SearchEngine = require('../src/search/SearchEngine');
const { chunk } = require('../src/utils/helpers');
const logger = require('../src/utils/logger');

const BATCH_SIZE = 1000;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 2000;

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function ingestFromFile(filePath, engine) {
  const absolutePath = path.resolve(filePath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`File not found: ${absolutePath}`);
  }

  const articles = [];

  try {
    const content = fs.readFileSync(absolutePath, 'utf-8');
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed)) {
      articles.push(...parsed);
    } else {
      articles.push(parsed);
    }
  } catch {
    const rl = readline.createInterface({ input: fs.createReadStream(absolutePath) });
    for await (const line of rl) {
      const trimmed = line.trim();
      if (trimmed) {
        try {
          articles.push(JSON.parse(trimmed));
        } catch {
          logger.warn('Skipping invalid JSON line');
        }
      }
    }
  }

  logger.info(`Loaded ${articles.length} articles from file`);
  return articles;
}

async function ingestFromUrl(url) {
  logger.info(`Downloading articles from ${url}`);
  const response = await axios.get(url, { timeout: 30000 });
  const data = response.data;
  if (Array.isArray(data)) return data;
  if (typeof data === 'object') return [data];
  return data
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

async function indexBatchWithRetry(engine, batch, attempt = 1) {
  try {
    return await engine._indexer.indexBatch(batch);
  } catch (err) {
    if (attempt < MAX_RETRIES) {
      logger.warn(`Batch failed (attempt ${attempt}), retrying in ${RETRY_DELAY_MS}ms`, { error: err.message });
      await sleep(RETRY_DELAY_MS * attempt);
      return indexBatchWithRetry(engine, batch, attempt + 1);
    }
    throw err;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const fileFlag = args.indexOf('--file');
  const urlFlag = args.indexOf('--url');

  const engine = new SearchEngine();
  await engine.initialize();

  let articles = [];

  if (fileFlag !== -1 && args[fileFlag + 1]) {
    articles = await ingestFromFile(args[fileFlag + 1], engine);
  } else if (urlFlag !== -1 && args[urlFlag + 1]) {
    articles = await ingestFromUrl(args[urlFlag + 1]);
  } else {
    articles = [
      { id: 'wiki-1', title: 'Node.js', body: 'Node.js is an open-source, cross-platform JavaScript runtime environment.', url: 'https://en.wikipedia.org/wiki/Node.js' },
      { id: 'wiki-2', title: 'Search engine', body: 'A search engine is an information retrieval system.', url: 'https://en.wikipedia.org/wiki/Search_engine' },
    ];
    logger.info('No source specified; using sample articles');
  }

  const batches = chunk(articles, BATCH_SIZE);
  let totalIndexed = 0;
  let totalFailed = 0;

  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i];
    process.stdout.write(`\rProcessing batch ${i + 1}/${batches.length}…`);

    try {
      const result = await indexBatchWithRetry(engine, batch);
      totalIndexed += result.indexed;
      totalFailed += result.failed;
    } catch (err) {
      logger.error(`Batch ${i + 1} failed permanently`, { error: err.message });
      totalFailed += batch.length;
    }
  }

  console.log();
  logger.info('Ingestion complete', {
    totalIndexed,
    totalFailed,
    total: articles.length,
    stats: engine.getStats(),
  });
}

main().catch((err) => {
  logger.error('Ingestion script failed', { error: err.message });
  process.exit(1);
});
