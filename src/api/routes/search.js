'use strict';

const { Router } = require('express');

function createSearchRouter(searchEngine) {
  const router = Router();

  router.get('/', async (req, res, next) => {
    try {
      const { q, page = 1, limit = 10 } = req.query;
      if (!q || q.trim().length === 0) {
        return res.status(400).json({ error: { message: 'Query parameter "q" is required', status: 400 } });
      }

      const results = await searchEngine.search(q, {
        page: parseInt(page, 10),
        pageSize: Math.min(parseInt(limit, 10), 100),
      });

      res.json(results);
    } catch (err) {
      next(err);
    }
  });

  router.get('/autocomplete', async (req, res, next) => {
    try {
      const { q, limit = 10 } = req.query;
      if (!q) {
        return res.json({ suggestions: [] });
      }

      const suggestions = await searchEngine.autocomplete(q, parseInt(limit, 10));
      res.json({ suggestions });
    } catch (err) {
      next(err);
    }
  });

  router.get('/suggest', async (req, res, next) => {
    try {
      const { q } = req.query;
      if (!q) {
        return res.json({ suggestions: [] });
      }

      const suggestions = await searchEngine.suggest(q);
      res.json({ suggestions });
    } catch (err) {
      next(err);
    }
  });

  router.get('/stats', (req, res) => {
    const stats = searchEngine.getStats();
    res.json({ stats });
  });

  return router;
}

module.exports = createSearchRouter;
