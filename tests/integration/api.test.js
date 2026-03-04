'use strict';

// Mock the database module so no real PostgreSQL connection is needed
jest.mock('../../src/config/database', () => ({
  query: jest.fn(),
  getClient: jest.fn(),
  withTransaction: jest.fn(),
  pool: { end: jest.fn() },
}));

const request = require('supertest');
const { app, searchEngine } = require('../../src/api/server');

describe('API Integration Tests', () => {
  beforeEach(async () => {
    // Re-create fresh in-memory components for isolation
    const InvertedIndex = require('../../src/data-structures/InvertedIndex');
    const Trie = require('../../src/data-structures/Trie');
    searchEngine._invertedIndex = new InvertedIndex();
    searchEngine._trie = new Trie();
    searchEngine._cache.clear();
    // Patch the indexer references
    searchEngine._indexer._invertedIndex = searchEngine._invertedIndex;
    searchEngine._indexer._trie = searchEngine._trie;
  });

  describe('GET /health', () => {
    test('returns 200 with status ok', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });
  });

  describe('POST /api/documents', () => {
    test('indexes a document and returns 201', async () => {
      const res = await request(app)
        .post('/api/documents')
        .send({ id: 'test-doc-1', title: 'Test Title', body: 'Test body content here' });
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('docId');
      expect(res.body.success).toBe(true);
    });

    test('returns 400 when body and title are missing', async () => {
      const res = await request(app)
        .post('/api/documents')
        .send({ id: 'bad-doc', url: 'http://example.com' });
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('POST /api/documents/batch', () => {
    test('bulk indexes documents', async () => {
      const res = await request(app)
        .post('/api/documents/batch')
        .send({
          documents: [
            { id: 'batch-1', title: 'Batch Doc 1', body: 'First batch document content' },
            { id: 'batch-2', title: 'Batch Doc 2', body: 'Second batch document content' },
          ],
        });
      expect(res.status).toBe(201);
      expect(res.body.total).toBe(2);
      expect(res.body.indexed).toBe(2);
    });

    test('returns 400 for empty documents array', async () => {
      const res = await request(app)
        .post('/api/documents/batch')
        .send({ documents: [] });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/search', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/documents')
        .send({ id: 'search-doc-1', title: 'JavaScript Guide', body: 'Learn JavaScript programming fundamentals' });
      await request(app)
        .post('/api/documents')
        .send({ id: 'search-doc-2', title: 'Python Tutorial', body: 'Python for data science and machine learning' });
    });

    test('returns search results', async () => {
      const res = await request(app).get('/api/search?q=javascript');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('results');
      expect(res.body).toHaveProperty('totalHits');
      expect(res.body).toHaveProperty('took');
    });

    test('returns 400 when q is missing', async () => {
      const res = await request(app).get('/api/search');
      expect(res.status).toBe(400);
    });

    test('respects page and limit parameters', async () => {
      const res = await request(app).get('/api/search?q=javascript&page=1&limit=5');
      expect(res.status).toBe(200);
      expect(res.body.pageSize).toBe(5);
    });
  });

  describe('GET /api/search/autocomplete', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/documents')
        .send({ id: 'auto-doc', body: 'programming paradigm performance profiling' });
    });

    test('returns suggestions', async () => {
      const res = await request(app).get('/api/search/autocomplete?q=prog');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('suggestions');
      expect(Array.isArray(res.body.suggestions)).toBe(true);
    });

    test('returns empty for no query', async () => {
      const res = await request(app).get('/api/search/autocomplete');
      expect(res.status).toBe(200);
      expect(res.body.suggestions).toEqual([]);
    });
  });

  describe('DELETE /api/documents/:id', () => {
    test('removes a document', async () => {
      // Index first
      await request(app)
        .post('/api/documents')
        .send({ id: 'del-doc', title: 'Delete Me', body: 'document to be deleted' });

      const delRes = await request(app).delete('/api/documents/del-doc');
      expect(delRes.status).toBe(200);
      expect(delRes.body).toHaveProperty('id', 'del-doc');
    });
  });

  describe('PUT /api/documents/:id', () => {
    test('reindexes a document', async () => {
      await request(app)
        .post('/api/documents')
        .send({ id: 'update-doc', body: 'original content' });

      const res = await request(app)
        .put('/api/documents/update-doc')
        .send({ body: 'updated content with new terms' });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  describe('GET /api/search/stats', () => {
    test('returns stats', async () => {
      const res = await request(app).get('/api/search/stats');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('stats');
    });
  });

  describe('Error handling', () => {
    test('returns 404 for unknown routes', async () => {
      const res = await request(app).get('/api/unknown-route');
      expect(res.status).toBe(404);
    });
  });
});
