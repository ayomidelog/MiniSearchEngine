'use strict';

class TrieNode {
  constructor() {
    this.children = new Map();
    this.isEndOfWord = false;
    this.documentIds = new Set();
    this.frequency = 0;
  }
}

module.exports = TrieNode;
