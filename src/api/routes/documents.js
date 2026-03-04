'use strict';

const { Router } = require('express');

function createDocumentsRouter(searchEngine) {
  const router = Router();

  router.post('/', async (req, res, next) => {
    try {
      const document = req.body;
      if (!document || (!document.body && !document.title)) {
        return res.status(400).json({
          error: { message: 'Document must have at least a "title" or "body" field', status: 400 },
        });
      }

      const result = await searchEngine.indexDocument(document);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/batch', async (req, res, next) => {
    try {
      const { documents } = req.body;
      if (!Array.isArray(documents) || documents.length === 0) {
        return res.status(400).json({
          error: { message: '"documents" must be a non-empty array', status: 400 },
        });
      }

      const results = await Promise.all(documents.map((doc) => searchEngine.indexDocument(doc)));
      const indexed = results.filter((r) => r.success).length;
      const failed = results.length - indexed;

      res.status(201).json({ indexed, failed, total: results.length, results });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      await searchEngine.removeDocument(id);
      res.json({ message: `Document ${id} removed`, id });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (searchEngine._docRepo) {
        const doc = await searchEngine._docRepo.findById(id);
        if (!doc) {
          return res.status(404).json({ error: { message: 'Document not found', status: 404 } });
        }
        return res.json(doc);
      }
      const terms = searchEngine._invertedIndex._docTerms.get(id);
      if (!terms) {
        return res.status(404).json({ error: { message: 'Document not found', status: 404 } });
      }
      res.json({ id, termCount: terms.size });
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const document = { ...updates, id };
      await searchEngine.removeDocument(id);
      const result = await searchEngine.indexDocument(document);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = createDocumentsRouter;
