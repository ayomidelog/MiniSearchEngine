'use strict';

const QueryParser = require('../../src/search/QueryParser');

describe('QueryParser', () => {
  let parser;

  beforeEach(() => {
    parser = new QueryParser();
  });

  describe('parse - simple terms', () => {
    test('parses a simple query', () => {
      const result = parser.parse('search engine');
      expect(result.type).toBe('simple');
      expect(result.terms).toContain('search');
      expect(result.terms).toContain('engine');
    });

    test('returns original query', () => {
      const result = parser.parse('hello world');
      expect(result.original).toBe('hello world');
    });
  });

  describe('parseBoolean', () => {
    test('parses AND operator', () => {
      const result = parser.parseBoolean('search AND engine');
      expect(result.must).toContain('engine');
    });

    test('parses OR operator', () => {
      const result = parser.parseBoolean('node OR python');
      expect(result.should).toContain('python');
    });

    test('parses NOT operator', () => {
      const result = parser.parseBoolean('search NOT spam');
      expect(result.mustNot).toContain('spam');
    });

    test('sets type to boolean for boolean query', () => {
      const result = parser.parse('cats AND dogs');
      expect(result.type).toBe('boolean');
    });
  });

  describe('parsePhrase', () => {
    test('extracts quoted phrases', () => {
      const phrases = parser.parsePhrase('"search engine" optimization');
      expect(phrases).toContain('search engine');
    });

    test('extracts multiple phrases', () => {
      const phrases = parser.parsePhrase('"quick brown" "fox jump"');
      expect(phrases.length).toBe(2);
    });

    test('returns empty array when no phrases', () => {
      expect(parser.parsePhrase('no phrases here')).toEqual([]);
    });

    test('sets type to phrase for phrase query', () => {
      const result = parser.parse('"exact phrase"');
      expect(result.type).toBe('phrase');
    });
  });

  describe('parseWildcard', () => {
    test('extracts wildcard prefix', () => {
      const wildcards = parser.parseWildcard('comput* science');
      expect(wildcards).toContain('comput');
    });

    test('returns empty for no wildcards', () => {
      expect(parser.parseWildcard('no wildcards')).toEqual([]);
    });
  });

  describe('parseFuzzy', () => {
    test('extracts fuzzy terms', () => {
      const fuzzy = parser.parseFuzzy('search~ engine');
      expect(fuzzy).toContain('search');
    });

    test('returns empty for no fuzzy', () => {
      expect(parser.parseFuzzy('no fuzzy here')).toEqual([]);
    });
  });

  describe('parseFieldSpecific', () => {
    test('extracts field:value pairs', () => {
      const fields = parser.parseFieldSpecific('title:javascript body:node');
      expect(fields.title).toBe('javascript');
      expect(fields.body).toBe('node');
    });

    test('returns empty object for no field syntax', () => {
      expect(parser.parseFieldSpecific('plain query')).toEqual({});
    });
  });

  describe('sanitize', () => {
    test('removes dangerous characters', () => {
      const sanitized = parser.sanitize('query <script> [test]');
      expect(sanitized).not.toContain('<');
      expect(sanitized).not.toContain('[');
    });

    test('trims whitespace', () => {
      expect(parser.sanitize('  hello  ')).toBe('hello');
    });

    test('handles empty input', () => {
      expect(parser.sanitize('')).toBe('');
    });

    test('handles null gracefully', () => {
      expect(parser.sanitize(null)).toBe('');
    });

    test('truncates very long queries', () => {
      const long = 'a'.repeat(1000);
      expect(parser.sanitize(long).length).toBeLessThanOrEqual(500);
    });
  });

  describe('tokenizeQuery', () => {
    test('splits query into tokens', () => {
      const tokens = parser.tokenizeQuery('hello world');
      expect(tokens).toContain('hello');
      expect(tokens).toContain('world');
    });

    test('excludes boolean operators', () => {
      const tokens = parser.tokenizeQuery('cats AND dogs');
      expect(tokens).not.toContain('AND');
    });

    test('removes wildcards and fuzzy markers from tokens', () => {
      const tokens = parser.tokenizeQuery('comput* search~');
      expect(tokens).toContain('comput');
      expect(tokens).toContain('search');
    });
  });
});
