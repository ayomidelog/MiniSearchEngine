'use strict';

const TFIDFCalculator = require('../../src/indexing/TFIDFCalculator');
const InvertedIndex = require('../../src/data-structures/InvertedIndex');

describe('TFIDFCalculator', () => {
  let calc;

  beforeEach(() => {
    calc = new TFIDFCalculator();
  });

  describe('computeTF', () => {
    test('returns 0 for absent term', () => {
      const tf = calc.computeTF('missing', new Map());
      expect(tf).toBe(0);
    });

    test('returns log-normalized value for present term', () => {
      const tf = calc.computeTF('cat', new Map([['cat', 3]]));
      expect(tf).toBeCloseTo(1 + Math.log(3), 5);
    });

    test('handles frequency of 1', () => {
      const tf = calc.computeTF('word', new Map([['word', 1]]));
      expect(tf).toBeCloseTo(1, 5);
    });
  });

  describe('computeIDF', () => {
    test('returns 0 when documentFrequency is 0', () => {
      expect(calc.computeIDF('term', 100, 0)).toBe(0);
    });

    test('returns 0 when documentCount is 0', () => {
      expect(calc.computeIDF('term', 0, 5)).toBe(0);
    });

    test('returns higher IDF for rare terms', () => {
      const rareIdf = calc.computeIDF('rare', 1000, 1);
      const commonIdf = calc.computeIDF('common', 1000, 500);
      expect(rareIdf).toBeGreaterThan(commonIdf);
    });
  });

  describe('computeTFIDF', () => {
    test('multiplies tf and idf', () => {
      const tfidf = calc.computeTFIDF(2, 3);
      expect(tfidf).toBe(6);
    });

    test('returns 0 when tf is 0', () => {
      expect(calc.computeTFIDF(0, 5)).toBe(0);
    });
  });

  describe('scoreDocument', () => {
    let index;
    beforeEach(() => {
      index = new InvertedIndex();
      index.addDocument('doc1', [
        { term: 'search', position: 0, field: 'body' },
        { term: 'engine', position: 1, field: 'body' },
      ]);
      index.addDocument('doc2', [
        { term: 'search', position: 0, field: 'body' },
      ]);
    });

    test('scores a document against query terms', () => {
      const score = calc.scoreDocument('doc1', ['search', 'engine'], index, 2);
      expect(score).toBeGreaterThan(0);
    });

    test('returns 0 for document with no matching terms', () => {
      const score = calc.scoreDocument('doc1', ['missing', 'term'], index, 2);
      expect(score).toBe(0);
    });

    test('document with more query terms scores higher', () => {
      const score1 = calc.scoreDocument('doc1', ['search', 'engine'], index, 2);
      const score2 = calc.scoreDocument('doc2', ['search', 'engine'], index, 2);
      expect(score1).toBeGreaterThan(score2);
    });
  });

  describe('scoreDocuments', () => {
    let index;
    beforeEach(() => {
      index = new InvertedIndex();
      index.addDocument('doc1', [
        { term: 'node', position: 0, field: 'body' },
        { term: 'javascript', position: 1, field: 'body' },
      ]);
      index.addDocument('doc2', [
        { term: 'python', position: 0, field: 'body' },
      ]);
    });

    test('returns a Map of docId to score', () => {
      const scores = calc.scoreDocuments(['doc1', 'doc2'], ['node', 'javascript'], index, 2);
      expect(scores).toBeInstanceOf(Map);
      expect(scores.has('doc1')).toBe(true);
      expect(scores.has('doc2')).toBe(true);
    });

    test('doc1 scores higher for its own terms', () => {
      const scores = calc.scoreDocuments(['doc1', 'doc2'], ['node', 'javascript'], index, 2);
      expect(scores.get('doc1')).toBeGreaterThan(scores.get('doc2'));
    });
  });

  describe('computeBM25', () => {
    test('returns a positive score for matching term', () => {
      const idf = calc.computeIDF('term', 100, 10);
      const score = calc.computeBM25(3, idf, 50, 100);
      expect(score).toBeGreaterThan(0);
    });

    test('returns 0 when avgFieldLength is 0', () => {
      expect(calc.computeBM25(3, 1.5, 50, 0)).toBe(0);
    });

    test('longer documents get lower score (b>0 penalizes length)', () => {
      const idf = 1.5;
      const shortScore = calc.computeBM25(3, idf, 50, 100);
      const longScore = calc.computeBM25(3, idf, 500, 100);
      expect(shortScore).toBeGreaterThan(longScore);
    });
  });
});
