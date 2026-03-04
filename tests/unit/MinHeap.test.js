'use strict';

const MinHeap = require('../../src/data-structures/MinHeap');

describe('MinHeap', () => {
  describe('default min-heap (numbers)', () => {
    let heap;
    beforeEach(() => {
      heap = new MinHeap();
    });

    test('push and pop returns elements in ascending order', () => {
      heap.push(5);
      heap.push(1);
      heap.push(3);
      heap.push(2);
      heap.push(4);
      expect(heap.pop()).toBe(1);
      expect(heap.pop()).toBe(2);
      expect(heap.pop()).toBe(3);
    });

    test('peek returns minimum without removing', () => {
      heap.push(10);
      heap.push(2);
      heap.push(7);
      expect(heap.peek()).toBe(2);
      expect(heap.size).toBe(3);
    });

    test('isEmpty returns true on empty heap', () => {
      expect(heap.isEmpty()).toBe(true);
    });

    test('isEmpty returns false after push', () => {
      heap.push(1);
      expect(heap.isEmpty()).toBe(false);
    });

    test('pop from empty heap returns undefined', () => {
      expect(heap.pop()).toBeUndefined();
    });

    test('size tracks correctly', () => {
      heap.push(1);
      heap.push(2);
      expect(heap.size).toBe(2);
      heap.pop();
      expect(heap.size).toBe(1);
    });

    test('clear empties the heap', () => {
      heap.push(1);
      heap.push(2);
      heap.clear();
      expect(heap.isEmpty()).toBe(true);
      expect(heap.size).toBe(0);
    });

    test('toArray returns sorted ascending array', () => {
      [5, 1, 3, 2, 4].forEach((n) => heap.push(n));
      expect(heap.toArray()).toEqual([1, 2, 3, 4, 5]);
    });
  });

  describe('custom comparator (max-heap on score)', () => {
    let maxHeap;
    beforeEach(() => {
      // Larger score = higher priority => invert comparison
      maxHeap = new MinHeap((a, b) => b - a);
    });

    test('pop returns largest element first', () => {
      maxHeap.push(3);
      maxHeap.push(10);
      maxHeap.push(1);
      expect(maxHeap.pop()).toBe(10);
      expect(maxHeap.pop()).toBe(3);
    });

    test('peek returns maximum', () => {
      maxHeap.push(5);
      maxHeap.push(20);
      maxHeap.push(15);
      expect(maxHeap.peek()).toBe(20);
    });
  });

  describe('topK static method', () => {
    test('returns top K smallest items (min comparator)', () => {
      const items = [5, 3, 8, 1, 9, 2, 7, 4, 6];
      const top3 = MinHeap.topK(items, 3, (a, b) => a - b);
      expect(top3).toEqual([1, 2, 3]);
    });

    test('returns top K largest items (inverted comparator)', () => {
      const items = [5, 3, 8, 1, 9, 2, 7, 4, 6];
      const top3 = MinHeap.topK(items, 3, (a, b) => b - a);
      expect(top3).toEqual([9, 8, 7]);
    });

    test('returns all items if k >= length', () => {
      const items = [3, 1, 2];
      const result = MinHeap.topK(items, 10, (a, b) => a - b);
      expect(result).toEqual([1, 2, 3]);
    });

    test('returns empty for empty array', () => {
      expect(MinHeap.topK([], 5)).toEqual([]);
    });

    test('returns empty for k=0', () => {
      expect(MinHeap.topK([1, 2, 3], 0)).toEqual([]);
    });

    test('works with scored document objects', () => {
      const docs = [
        { docId: 'a', score: 0.5 },
        { docId: 'b', score: 0.9 },
        { docId: 'c', score: 0.1 },
        { docId: 'd', score: 0.7 },
      ];
      const top2 = MinHeap.topK(docs, 2, (a, b) => b.score - a.score);
      expect(top2[0].docId).toBe('b');
      expect(top2[1].docId).toBe('d');
    });
  });

  describe('edge cases', () => {
    test('handles single element', () => {
      const h = new MinHeap();
      h.push(42);
      expect(h.peek()).toBe(42);
      expect(h.pop()).toBe(42);
      expect(h.isEmpty()).toBe(true);
    });

    test('handles duplicate values', () => {
      const h = new MinHeap();
      h.push(3);
      h.push(3);
      h.push(3);
      expect(h.pop()).toBe(3);
      expect(h.pop()).toBe(3);
      expect(h.size).toBe(1);
    });
  });
});
