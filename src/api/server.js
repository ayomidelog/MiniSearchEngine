'use strict';

require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');

const requestLogger = require('./middleware/requestLogger');
const rateLimiter = require('./middleware/rateLimiter');
const errorHandler = require('./middleware/errorHandler');
const createSearchRouter = require('./routes/search');
const createDocumentsRouter = require('./routes/documents');
const SearchEngine = require('../search/SearchEngine');
const logger = require('../utils/logger');

const app = express();

app.use(helmet());
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);
app.use(rateLimiter);

app.get('/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

const searchEngine = new SearchEngine();
const searchRouter = createSearchRouter(searchEngine);

app.use('/api/search', searchRouter);
app.use('/api/autocomplete', (req, res, next) => {
  req.url = '/autocomplete' + (req.url === '/' ? '' : req.url);
  searchRouter(req, res, next);
});
app.use('/api/documents', createDocumentsRouter(searchEngine));

app.use((req, res) => {
  res.status(404).json({ error: { message: 'Not found', status: 404 } });
});

app.use(errorHandler);

const PORT = parseInt(process.env.PORT || '3000', 10);

async function start() {
  await searchEngine.initialize();

  const server = app.listen(PORT, () => {
    logger.info(`Search engine API running on port ${PORT}`);
  });

  const shutdown = async (signal) => {
    logger.info(`Received ${signal}, shutting down gracefully`);
    server.close(() => {
      logger.info('HTTP server closed');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  return server;
}

if (require.main === module) {
  start().catch((err) => {
    logger.error('Failed to start server', { error: err.message });
    process.exit(1);
  });
}

module.exports = { app, searchEngine, start };
