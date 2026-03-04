'use strict';

class MinHeap {
  constructor(comparator) {
    this._heap = [];
    this._cmp = comparator || ((a, b) => a - b);
  }

  get size() {
    return this._heap.length;
  }

  isEmpty() {
    return this._heap.length === 0;
  }

  push(item) {
    this._heap.push(item);
    this._heapifyUp(this._heap.length - 1);
  }

  pop() {
    if (this.isEmpty()) return undefined;
    const top = this._heap[0];
    const last = this._heap.pop();
    if (this._heap.length > 0) {
      this._heap[0] = last;
      this._heapifyDown(0);
    }
    return top;
  }

  peek() {
    return this._heap[0];
  }

  toArray() {
    const copy = new MinHeap(this._cmp);
    copy._heap = [...this._heap];
    const result = [];
    while (!copy.isEmpty()) {
      result.push(copy.pop());
    }
    return result;
  }

  clear() {
    this._heap = [];
  }

  static topK(items, k, comparator) {
    if (!items || items.length === 0 || k <= 0) return [];
    const cmp = comparator || ((a, b) => a - b);
    const invertedCmp = (a, b) => -cmp(a, b);
    const heap = new MinHeap(invertedCmp);

    for (const item of items) {
      if (heap.size < k) {
        heap.push(item);
      } else if (cmp(item, heap.peek()) < 0) {
        heap.pop();
        heap.push(item);
      }
    }

    return heap.toArray().reverse();
  }

  // ─── Internal ──────────────────────────────────────────────────────────────

  _heapifyUp(index) {
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this._cmp(this._heap[index], this._heap[parent]) < 0) {
        [this._heap[index], this._heap[parent]] = [this._heap[parent], this._heap[index]];
        index = parent;
      } else {
        break;
      }
    }
  }

  _heapifyDown(index) {
    const n = this._heap.length;
    while (true) {
      let smallest = index;
      const left = 2 * index + 1;
      const right = 2 * index + 2;

      if (left < n && this._cmp(this._heap[left], this._heap[smallest]) < 0) {
        smallest = left;
      }
      if (right < n && this._cmp(this._heap[right], this._heap[smallest]) < 0) {
        smallest = right;
      }

      if (smallest !== index) {
        [this._heap[index], this._heap[smallest]] = [this._heap[smallest], this._heap[index]];
        index = smallest;
      } else {
        break;
      }
    }
  }
}

module.exports = MinHeap;
