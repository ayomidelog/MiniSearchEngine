'use strict';

const InvertedIndex = require('../../src/data-structures/InvertedIndex');

describe('InvertedIndex', () => {
  let index;

  beforeEach(() => {
    index = new InvertedIndex();
  });

  describe('addDocument and search', () => {
    test('adds a document and searches for its terms', () => {
      index.addDocument('doc1', [
        { term: 'hello', position: 0, field: 'body' },
        { term: 'world', position: 1, field: 'body' },
      ]);
      const results = index.search('hello');
      expect(results.length).toBe(1);
      expect(results[0].docId).toBe('doc1');
    });

    test('term frequency is counted correctly', () => {
      index.addDocument('doc1', [
        { term: 'cat', position: 0, field: 'body' },
        { term: 'cat', position: 2, field: 'body' },
        { term: 'cat', position: 4, field: 'body' },
      ]);
      expect(index.getTermFrequency('cat', 'doc1')).toBe(3);
    });

    test('returns empty array for missing term', () => {
      expect(index.search('nonexistent')).toEqual([]);
    });

    test('documentCount increases correctly', () => {
      index.addDocument('doc1', [{ term: 'a', position: 0, field: 'body' }]);
      index.addDocument('doc2', [{ term: 'b', position: 0, field: 'body' }]);
      expect(index.documentCount).toBe(2);
    });

    test('size reflects unique terms', () => {
      index.addDocument('doc1', [
        { term: 'foo', position: 0, field: 'body' },
        { term: 'bar', position: 1, field: 'body' },
      ]);
      expect(index.size).toBe(2);
    });
  });

  describe('getPostingsList', () => {
    test('returns a map with correct entries', () => {
      index.addDocument('doc1', [{ term: 'test', position: 0, field: 'title' }]);
      const postings = index.getPostingsList('test');
      expect(postings).not.toBeNull();
      expect(postings.has('doc1')).toBe(true);
      expect(postings.get('doc1').fields).toContain('title');
    });

    test('returns null for missing term', () => {
      expect(index.getPostingsList('missing')).toBeNull();
    });
  });

  describe('getDocumentFrequency', () => {
    test('returns correct document frequency', () => {
      index.addDocument('doc1', [{ term: 'cat', position: 0, field: 'body' }]);
      index.addDocument('doc2', [{ term: 'cat', position: 0, field: 'body' }]);
      index.addDocument('doc3', [{ term: 'dog', position: 0, field: 'body' }]);
      expect(index.getDocumentFrequency('cat')).toBe(2);
      expect(index.getDocumentFrequency('dog')).toBe(1);
      expect(index.getDocumentFrequency('bird')).toBe(0);
    });
  });

  describe('removeDocument', () => {
    test('removes document and its terms', () => {
      index.addDocument('doc1', [{ term: 'hello', position: 0, field: 'body' }]);
      index.removeDocument('doc1');
      expect(index.search('hello')).toEqual([]);
      expect(index.documentCount).toBe(0);
    });

    test('removes only the specified document', () => {
      index.addDocument('doc1', [{ term: 'cat', position: 0, field: 'body' }]);
      index.addDocument('doc2', [{ term: 'cat', position: 0, field: 'body' }]);
      index.removeDocument('doc1');
      const results = index.search('cat');
      expect(results.length).toBe(1);
      expect(results[0].docId).toBe('doc2');
    });

    test('removing non-existent doc does nothing', () => {
      expect(() => index.removeDocument('nonexistent')).not.toThrow();
    });
  });

  describe('phraseSearch', () => {
    beforeEach(() => {
      index.addDocument('doc1', [
        { term: 'quick', position: 0, field: 'body' },
        { term: 'brown', position: 1, field: 'body' },
        { term: 'fox',   position: 2, field: 'body' },
      ]);
      index.addDocument('doc2', [
        { term: 'quick', position: 0, field: 'body' },
        { term: 'fox',   position: 2, field: 'body' },
      ]);
    });

    test('finds documents where terms appear consecutively', () => {
      const results = index.phraseSearch(['quick', 'brown', 'fox']);
      expect(results).toContain('doc1');
      expect(results).not.toContain('doc2');
    });

    test('returns single-term phrase', () => {
      const results = index.phraseSearch(['quick']);
      expect(results).toContain('doc1');
      expect(results).toContain('doc2');
    });

    test('returns empty for missing phrase', () => {
      const results = index.phraseSearch(['missing', 'phrase']);
      expect(results).toEqual([]);
    });
  });

  describe('getAllTerms', () => {
    test('returns all unique terms', () => {
      index.addDocument('doc1', [
        { term: 'alpha', position: 0, field: 'body' },
        { term: 'beta', position: 1, field: 'body' },
      ]);
      const terms = index.getAllTerms();
      expect(terms).toContain('alpha');
      expect(terms).toContain('beta');
    });
  });

  describe('serialization', () => {
    test('serialize and deserialize round-trips correctly', () => {
      index.addDocument('doc1', [
        { term: 'hello', position: 0, field: 'body' },
        { term: 'world', position: 1, field: 'body' },
      ]);
      const data = index.serialize();

      const index2 = new InvertedIndex();
      index2.deserialize(data);

      expect(index2.search('hello').length).toBe(1);
      expect(index2.documentCount).toBe(1);
      expect(index2.size).toBe(2);
    });
  });
});
