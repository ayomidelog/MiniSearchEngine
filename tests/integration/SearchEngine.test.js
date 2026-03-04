'use strict';

const SearchEngine = require('../../src/search/SearchEngine');

describe('SearchEngine (integration – in-memory)', () => {
  let engine;

  beforeEach(async () => {
    engine = new SearchEngine();
    await engine.initialize();
  });

  describe('indexDocument and basic search', () => {
    test('indexes a document and finds it', async () => {
      await engine.indexDocument({ id: 'doc1', title: 'JavaScript Tutorial', body: 'Learn JavaScript programming' });
      const { results } = await engine.search('javascript');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].docId).toBe('doc1');
    });

    test('indexes multiple documents', async () => {
      await engine.indexDocument({ id: 'doc1', title: 'Node.js Guide', body: 'Node.js is great for server-side JavaScript' });
      await engine.indexDocument({ id: 'doc2', title: 'Python Basics', body: 'Python is great for data science' });
      await engine.indexDocument({ id: 'doc3', title: 'React Tutorial', body: 'React is a JavaScript UI library' });

      const { results } = await engine.search('javascript');
      const docIds = results.map((r) => r.docId);
      expect(docIds).toContain('doc1');
      expect(docIds).toContain('doc3');
      expect(docIds).not.toContain('doc2');
    });
  });

  describe('TF-IDF scoring', () => {
    test('document with more term occurrences scores higher', async () => {
      await engine.indexDocument({ id: 'high', title: 'Search Engine', body: 'search search search full text search engine' });
      await engine.indexDocument({ id: 'low',  title: 'Other Topic',  body: 'search for information' });

      const { results } = await engine.search('search');
      const highScore = results.find((r) => r.docId === 'high')?.score || 0;
      const lowScore  = results.find((r) => r.docId === 'low')?.score  || 0;
      expect(highScore).toBeGreaterThan(lowScore);
    });
  });

  describe('removeDocument', () => {
    test('removes document from results', async () => {
      await engine.indexDocument({ id: 'rm1', title: 'Remove me', body: 'this document will be removed' });
      await engine.removeDocument('rm1');
      const { results } = await engine.search('remove');
      const docIds = results.map((r) => r.docId);
      expect(docIds).not.toContain('rm1');
    });
  });

  describe('autocomplete', () => {
    test('returns suggestions for prefix', async () => {
      await engine.indexDocument({ id: 'ac1', body: 'programming paradigms performance' });
      const suggestions = await engine.autocomplete('prog');
      expect(Array.isArray(suggestions)).toBe(true);
    });

    test('returns empty array for empty prefix', async () => {
      const suggestions = await engine.autocomplete('');
      expect(suggestions).toEqual([]);
    });
  });

  describe('boolean search', () => {
    beforeEach(async () => {
      await engine.indexDocument({ id: 'b1', body: 'node javascript backend server' });
      await engine.indexDocument({ id: 'b2', body: 'python machine learning data science' });
      await engine.indexDocument({ id: 'b3', body: 'javascript frontend react components' });
    });

    test('AND: finds docs containing both terms', async () => {
      const { results } = await engine.search('javascript AND backend');
      const docIds = results.map((r) => r.docId);
      expect(docIds).toContain('b1');
    });

    test('NOT: excludes docs containing term', async () => {
      const { results } = await engine.search('javascript NOT react');
      const docIds = results.map((r) => r.docId);
      expect(docIds).not.toContain('b3');
    });
  });

  describe('phrase search', () => {
    test('finds documents with exact phrase', async () => {
      await engine.indexDocument({ id: 'p1', body: 'the quick brown fox' });
      await engine.indexDocument({ id: 'p2', body: 'the quick red fox' });

      const { results } = await engine.search('"quick brown"');
      const docIds = results.map((r) => r.docId);
      expect(docIds).toContain('p1');
    });
  });

  describe('pagination', () => {
    test('returns correct page of results', async () => {
      for (let i = 0; i < 15; i++) {
        await engine.indexDocument({ id: `pg${i}`, body: 'pagination test document content node' });
      }
      const page1 = await engine.search('pagination', { page: 1, pageSize: 5 });
      const page2 = await engine.search('pagination', { page: 2, pageSize: 5 });

      expect(page1.results.length).toBeLessThanOrEqual(5);
      expect(page2.results.length).toBeLessThanOrEqual(5);
      expect(page1.pageSize).toBe(5);
    });
  });

  describe('getStats', () => {
    test('returns stats object', async () => {
      await engine.indexDocument({ id: 'stat1', body: 'stats test' });
      const stats = engine.getStats();
      expect(stats).toHaveProperty('termCount');
      expect(stats).toHaveProperty('documentCount');
      expect(stats.documentCount).toBeGreaterThanOrEqual(1);
    });
  });

  describe('suggest', () => {
    test('returns suggestion array', async () => {
      await engine.indexDocument({ id: 's1', body: 'javascript programming tutorial advanced' });
      const suggestions = await engine.suggest('javascript');
      expect(Array.isArray(suggestions)).toBe(true);
    });
  });
});
