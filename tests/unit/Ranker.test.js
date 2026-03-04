'use strict';

const Ranker = require('../../src/search/Ranker');
const InvertedIndex = require('../../src/data-structures/InvertedIndex');

describe('Ranker', () => {
  let ranker;
  let index;

  beforeEach(() => {
    ranker = new Ranker();
    index = new InvertedIndex();

    index.addDocument('doc1', [
      { term: 'search', position: 0, field: 'title' },
      { term: 'engine', position: 1, field: 'title' },
      { term: 'fast',   position: 2, field: 'body' },
    ]);
    index.addDocument('doc2', [
      { term: 'search', position: 0, field: 'body' },
      { term: 'slow',   position: 1, field: 'body' },
    ]);
    index.addDocument('doc3', [
      { term: 'database', position: 0, field: 'body' },
    ]);
  });

  describe('rank', () => {
    test('returns an array of scored documents', () => {
      const results = ranker.rank(['doc1', 'doc2'], ['search', 'engine'], index, 3);
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBeGreaterThan(0);
      expect(results[0]).toHaveProperty('docId');
      expect(results[0]).toHaveProperty('score');
    });

    test('doc1 (title match) scores higher than doc2 (body match)', () => {
      const results = ranker.rank(['doc1', 'doc2'], ['search', 'engine'], index, 3);
      const doc1Score = results.find((r) => r.docId === 'doc1')?.score || 0;
      const doc2Score = results.find((r) => r.docId === 'doc2')?.score || 0;
      expect(doc1Score).toBeGreaterThan(doc2Score);
    });

    test('respects k option via getTopK', () => {
      const results = ranker.rank(['doc1', 'doc2', 'doc3'], ['search'], index, 3, { k: 1 });
      expect(results.length).toBe(1);
    });
  });

  describe('getTopK', () => {
    test('returns top-K highest scoring docs', () => {
      const docs = [
        { docId: 'a', score: 0.2 },
        { docId: 'b', score: 0.9 },
        { docId: 'c', score: 0.5 },
        { docId: 'd', score: 0.7 },
      ];
      const top2 = ranker.getTopK(docs, 2);
      expect(top2.length).toBe(2);
      expect(top2[0].docId).toBe('b');
      expect(top2[1].docId).toBe('d');
    });

    test('returns all docs when k >= length', () => {
      const docs = [
        { docId: 'a', score: 0.2 },
        { docId: 'b', score: 0.9 },
      ];
      const result = ranker.getTopK(docs, 10);
      expect(result.length).toBe(2);
    });

    test('returns empty for empty input', () => {
      expect(ranker.getTopK([], 5)).toEqual([]);
    });
  });

  describe('applyBoosts', () => {
    test('multiplies scores by boost factors', () => {
      const scores = new Map([['doc1', 1.0], ['doc2', 2.0]]);
      const boosts = new Map([['doc1', 3.0]]);
      const boosted = ranker.applyBoosts(scores, boosts);
      expect(boosted.get('doc1')).toBe(3.0);
      expect(boosted.get('doc2')).toBe(2.0); // no boost = 1.0
    });
  });

  describe('computePositionBoost', () => {
    test('earlier positions give higher boost', () => {
      const earlyBoost = ranker.computePositionBoost([0, 5]);
      const lateBoost = ranker.computePositionBoost([100, 200]);
      expect(earlyBoost).toBeGreaterThan(lateBoost);
    });

    test('returns 1.0 for empty positions', () => {
      expect(ranker.computePositionBoost([])).toBe(1.0);
    });
  });

  describe('computeFieldBoost', () => {
    test('title field gets higher boost than body', () => {
      const titleBoost = ranker.computeFieldBoost(['title']);
      const bodyBoost = ranker.computeFieldBoost(['body']);
      expect(titleBoost).toBeGreaterThan(bodyBoost);
    });

    test('returns body boost for empty fields', () => {
      expect(ranker.computeFieldBoost([])).toBeGreaterThan(0);
    });
  });

  describe('normalize', () => {
    test('normalizes scores to [0, 1]', () => {
      const scores = new Map([['doc1', 10], ['doc2', 5], ['doc3', 2]]);
      const normalized = ranker.normalize(scores);
      expect(normalized.get('doc1')).toBe(1.0);
      expect(normalized.get('doc2')).toBe(0.5);
      expect(normalized.get('doc3')).toBeLessThan(0.5);
    });

    test('handles all-zero scores', () => {
      const scores = new Map([['doc1', 0], ['doc2', 0]]);
      const normalized = ranker.normalize(scores);
      expect(normalized.get('doc1')).toBe(0);
    });

    test('handles empty map', () => {
      const normalized = ranker.normalize(new Map());
      expect(normalized.size).toBe(0);
    });
  });
});
