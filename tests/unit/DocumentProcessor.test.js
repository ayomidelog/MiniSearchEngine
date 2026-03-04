'use strict';

const DocumentProcessor = require('../../src/indexing/DocumentProcessor');

describe('DocumentProcessor', () => {
  let processor;

  beforeEach(() => {
    processor = new DocumentProcessor();
  });

  describe('normalize', () => {
    test('lowercases text', () => {
      expect(processor.normalize('Hello World')).toBe('hello world');
    });

    test('removes special characters', () => {
      const result = processor.normalize('Hello, World!');
      expect(result).not.toContain(',');
      expect(result).not.toContain('!');
      expect(result).toContain('hello');
      expect(result).toContain('world');
    });

    test('handles empty string', () => {
      expect(processor.normalize('')).toBe('');
    });

    test('handles null/undefined gracefully', () => {
      expect(processor.normalize(null)).toBe('');
      expect(processor.normalize(undefined)).toBe('');
    });
  });

  describe('tokenize', () => {
    test('splits text into tokens', () => {
      const tokens = processor.tokenize('hello world foo');
      expect(tokens).toEqual(['hello', 'world', 'foo']);
    });

    test('handles multiple spaces', () => {
      const tokens = processor.tokenize('hello   world');
      expect(tokens.length).toBe(2);
    });

    test('returns empty array for empty string', () => {
      expect(processor.tokenize('')).toEqual([]);
    });
  });

  describe('removeStopWords', () => {
    test('removes common stop words', () => {
      const tokens = ['the', 'quick', 'brown', 'fox', 'is', 'a'];
      const filtered = processor.removeStopWords(tokens);
      expect(filtered).not.toContain('the');
      expect(filtered).not.toContain('is');
      expect(filtered).not.toContain('a');
    });

    test('keeps non-stop words', () => {
      const tokens = ['javascript', 'node', 'search'];
      const filtered = processor.removeStopWords(tokens);
      expect(filtered.length).toBeGreaterThan(0);
    });

    test('handles empty array', () => {
      expect(processor.removeStopWords([])).toEqual([]);
    });
  });

  describe('stem', () => {
    test('stems "running" to "run"', () => {
      expect(processor.stem('running')).toBe('run');
    });

    test('stems "computers" to "comput"', () => {
      expect(processor.stem('computers')).toBe('comput');
    });

    test('handles empty string', () => {
      expect(processor.stem('')).toBe('');
    });
  });

  describe('extractNgrams', () => {
    test('extracts bigrams', () => {
      const tokens = ['hello', 'world', 'foo'];
      const bigrams = processor.extractNgrams(tokens, 2);
      expect(bigrams).toContain('hello world');
      expect(bigrams).toContain('world foo');
    });

    test('extracts trigrams', () => {
      const tokens = ['a', 'b', 'c', 'd'];
      const trigrams = processor.extractNgrams(tokens, 3);
      expect(trigrams).toContain('a b c');
      expect(trigrams).toContain('b c d');
    });

    test('returns empty when tokens fewer than n', () => {
      const result = processor.extractNgrams(['only'], 2);
      expect(result).toEqual([]);
    });
  });

  describe('getTermPositions', () => {
    test('maps terms to their positions', () => {
      const tokens = ['cat', 'dog', 'cat', 'bird'];
      const positions = processor.getTermPositions(tokens);
      expect(positions.get('cat')).toEqual([0, 2]);
      expect(positions.get('dog')).toEqual([1]);
      expect(positions.get('bird')).toEqual([3]);
    });
  });

  describe('isStopWord', () => {
    test('returns true for stop word', () => {
      expect(processor.isStopWord('the')).toBe(true);
    });

    test('returns false for content word', () => {
      expect(processor.isStopWord('javascript')).toBe(false);
    });
  });

  describe('process (full pipeline)', () => {
    test('processes text into tokens and term frequencies', () => {
      const result = processor.process('The quick brown fox jumps over the lazy dog');
      expect(result.tokens).toBeDefined();
      expect(result.termFrequencies).toBeInstanceOf(Map);
      expect(result.uniqueTerms).toBeInstanceOf(Set);
      // Stop words should be removed
      expect(result.tokens).not.toContain('the');
    });

    test('returns stemmed tokens', () => {
      const result = processor.process('running jumping swimming');
      // All tokens should be stemmed
      const tokenArr = result.tokens;
      expect(tokenArr.length).toBeGreaterThan(0);
    });

    test('handles empty text', () => {
      const result = processor.process('');
      expect(result.tokens).toEqual([]);
      expect(result.termFrequencies.size).toBe(0);
    });
  });
});
