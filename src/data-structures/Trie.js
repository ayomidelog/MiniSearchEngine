'use strict';

const TrieNode = require('./TrieNode');

class Trie {
  constructor() {
    this._root = new TrieNode();
    this._size = 0;
  }

  get size() {
    return this._size;
  }

  insert(word, docId) {
    if (!word || typeof word !== 'string') return;
    let node = this._root;
    for (const char of word) {
      if (!node.children.has(char)) {
        node.children.set(char, new TrieNode());
      }
      node = node.children.get(char);
    }
    if (!node.isEndOfWord) {
      node.isEndOfWord = true;
      this._size++;
    }
    if (docId !== undefined && docId !== null) {
      node.documentIds.add(docId);
    }
    node.frequency++;
  }

  search(word) {
    const node = this._traverseTo(word);
    if (node && node.isEndOfWord) {
      return { found: true, node };
    }
    return { found: false, node: null };
  }

  startsWith(prefix) {
    return this._traverseTo(prefix) !== null;
  }

  getAllWordsWithPrefix(prefix, limit = 20) {
    const results = [];
    const prefixNode = this._traverseTo(prefix);
    if (!prefixNode) return results;
    this._collectWords(prefixNode, prefix, results, limit);
    return results;
  }

  delete(word, docId) {
    if (!word) return false;
    const path = [];
    let node = this._root;

    for (const char of word) {
      if (!node.children.has(char)) return false;
      path.push({ node, char });
      node = node.children.get(char);
    }

    if (!node.isEndOfWord) return false;

    if (docId !== undefined) {
      const removed = node.documentIds.delete(docId);
      if (removed) {
        node.frequency = Math.max(0, node.frequency - 1);
      }
    } else {
      node.frequency = Math.max(0, node.frequency - 1);
      node.documentIds.clear();
    }

    if (node.documentIds.size === 0) {
      node.isEndOfWord = false;
      this._size--;

      for (let i = path.length - 1; i >= 0; i--) {
        const { node: parent, char } = path[i];
        const child = parent.children.get(char);
        if (!child.isEndOfWord && child.children.size === 0) {
          parent.children.delete(char);
        } else {
          break;
        }
      }
      return true;
    }
    return false;
  }

  getSuggestions(prefix, limit = 10) {
    const words = this.getAllWordsWithPrefix(prefix, limit * 3);
    words.sort((a, b) => b.frequency - a.frequency);
    return words.slice(0, limit);
  }

  serialize() {
    return {
      size: this._size,
      root: this._serializeNode(this._root),
    };
  }

  deserialize(data) {
    if (!data || !data.root) return;
    this._size = data.size || 0;
    this._root = this._deserializeNode(data.root);
  }

  // ─── Private Helpers ──────────────────────────────────────────────────────

  _traverseTo(str) {
    if (!str) return this._root;
    let node = this._root;
    for (const char of str) {
      if (!node.children.has(char)) return null;
      node = node.children.get(char);
    }
    return node;
  }

  _collectWords(node, prefix, results, limit) {
    if (results.length >= limit) return;
    if (node.isEndOfWord) {
      results.push({
        word: prefix,
        frequency: node.frequency,
        documentIds: new Set(node.documentIds),
      });
    }
    for (const [char, child] of node.children) {
      if (results.length >= limit) break;
      this._collectWords(child, prefix + char, results, limit);
    }
  }

  _serializeNode(node) {
    const children = {};
    for (const [char, child] of node.children) {
      children[char] = this._serializeNode(child);
    }
    return {
      children,
      isEndOfWord: node.isEndOfWord,
      documentIds: Array.from(node.documentIds),
      frequency: node.frequency,
    };
  }

  _deserializeNode(data) {
    const node = new TrieNode();
    node.isEndOfWord = data.isEndOfWord || false;
    node.documentIds = new Set(data.documentIds || []);
    node.frequency = data.frequency || 0;
    for (const [char, childData] of Object.entries(data.children || {})) {
      node.children.set(char, this._deserializeNode(childData));
    }
    return node;
  }
}

module.exports = Trie;
