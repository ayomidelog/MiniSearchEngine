'use strict';

const Trie = require('../../src/data-structures/Trie');

describe('Trie', () => {
  let trie;

  beforeEach(() => {
    trie = new Trie();
  });

  describe('insert and search', () => {
    test('inserts a word and finds it', () => {
      trie.insert('hello', 'doc1');
      const { found, node } = trie.search('hello');
      expect(found).toBe(true);
      expect(node).not.toBeNull();
      expect(node.documentIds.has('doc1')).toBe(true);
    });

    test('returns not found for missing word', () => {
      trie.insert('hello', 'doc1');
      const { found } = trie.search('hell');
      expect(found).toBe(false);
    });

    test('size increases on new inserts', () => {
      trie.insert('apple', 'doc1');
      trie.insert('banana', 'doc2');
      expect(trie.size).toBe(2);
    });

    test('size does not increase on duplicate word', () => {
      trie.insert('apple', 'doc1');
      trie.insert('apple', 'doc2');
      expect(trie.size).toBe(1);
    });

    test('accumulates frequency on repeated inserts', () => {
      trie.insert('apple', 'doc1');
      trie.insert('apple', 'doc2');
      const { node } = trie.search('apple');
      expect(node.frequency).toBe(2);
    });
  });

  describe('startsWith', () => {
    test('returns true for existing prefix', () => {
      trie.insert('hello', 'doc1');
      expect(trie.startsWith('hel')).toBe(true);
    });

    test('returns false for non-existing prefix', () => {
      trie.insert('hello', 'doc1');
      expect(trie.startsWith('xyz')).toBe(false);
    });
  });

  describe('getAllWordsWithPrefix', () => {
    beforeEach(() => {
      trie.insert('apple', 'doc1');
      trie.insert('application', 'doc2');
      trie.insert('apply', 'doc3');
      trie.insert('banana', 'doc4');
    });

    test('returns all words matching prefix', () => {
      const words = trie.getAllWordsWithPrefix('app');
      const wordList = words.map((w) => w.word);
      expect(wordList).toContain('apple');
      expect(wordList).toContain('application');
      expect(wordList).toContain('apply');
      expect(wordList).not.toContain('banana');
    });

    test('respects limit parameter', () => {
      const words = trie.getAllWordsWithPrefix('app', 2);
      expect(words.length).toBeLessThanOrEqual(2);
    });

    test('returns empty array for no match', () => {
      const words = trie.getAllWordsWithPrefix('xyz');
      expect(words).toEqual([]);
    });
  });

  describe('getSuggestions', () => {
    beforeEach(() => {
      trie.insert('apple', 'doc1');
      trie.insert('apple', 'doc1'); // freq=2
      trie.insert('application', 'doc2'); // freq=1
    });

    test('returns suggestions sorted by frequency', () => {
      const suggestions = trie.getSuggestions('app');
      expect(suggestions[0].word).toBe('apple');
      expect(suggestions[0].frequency).toBeGreaterThanOrEqual(suggestions[1].frequency);
    });

    test('respects limit', () => {
      const suggestions = trie.getSuggestions('app', 1);
      expect(suggestions.length).toBe(1);
    });
  });

  describe('delete', () => {
    test('deletes a word and it cannot be found', () => {
      trie.insert('hello', 'doc1');
      trie.delete('hello', 'doc1');
      const { found } = trie.search('hello');
      expect(found).toBe(false);
    });

    test('returns false when deleting non-existent word', () => {
      const result = trie.delete('nonexistent');
      expect(result).toBe(false);
    });

    test('size decreases after delete', () => {
      trie.insert('hello', 'doc1');
      trie.delete('hello', 'doc1');
      expect(trie.size).toBe(0);
    });

    test('keeps word if other docs still reference it', () => {
      trie.insert('hello', 'doc1');
      trie.insert('hello', 'doc2');
      trie.delete('hello', 'doc1');
      const { found } = trie.search('hello');
      expect(found).toBe(true);
    });
  });

  describe('serialization', () => {
    test('serialize and deserialize round-trips correctly', () => {
      trie.insert('hello', 'doc1');
      trie.insert('world', 'doc2');
      const data = trie.serialize();

      const trie2 = new Trie();
      trie2.deserialize(data);

      expect(trie2.search('hello').found).toBe(true);
      expect(trie2.search('world').found).toBe(true);
      expect(trie2.size).toBe(2);
    });

    test('serialized data contains expected fields', () => {
      trie.insert('test', 'doc1');
      const data = trie.serialize();
      expect(data).toHaveProperty('size', 1);
      expect(data).toHaveProperty('root');
    });
  });

  describe('edge cases', () => {
    test('handles empty string gracefully', () => {
      trie.insert('', 'doc1');
      expect(trie.size).toBe(0);
    });

    test('handles unicode characters', () => {
      trie.insert('café', 'doc1');
      const { found } = trie.search('café');
      expect(found).toBe(true);
    });

    test('handles long strings', () => {
      const longWord = 'a'.repeat(1000);
      trie.insert(longWord, 'doc1');
      const { found } = trie.search(longWord);
      expect(found).toBe(true);
    });

    test('search on empty trie returns not found', () => {
      const { found } = trie.search('anything');
      expect(found).toBe(false);
    });
  });
});
