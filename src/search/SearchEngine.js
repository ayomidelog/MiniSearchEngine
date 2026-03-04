'use strict';

const InvertedIndex = require('../data-structures/InvertedIndex');
const Trie = require('../data-structures/Trie');
const DocumentProcessor = require('../indexing/DocumentProcessor');
const Indexer = require('../indexing/Indexer');
const QueryParser = require('./QueryParser');
const Ranker = require('./Ranker');
const logger = require('../utils/logger');
const {
  MAX_RESULTS,
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  CACHE_TTL,
  CACHE_MAX_SIZE,
  AUTOCOMPLETE_LIMIT,
  MIN_SCORE_THRESHOLD,
} = require('../config/constants');

class SearchEngine {
  constructor(config = {}) {
    this._config = config;
    this._invertedIndex = new InvertedIndex();
    this._trie = new Trie();
    this._processor = new DocumentProcessor();
    this._queryParser = new QueryParser();
    this._ranker = new Ranker();

    this._docRepo = config.documentRepository || null;
    this._indexRepo = config.indexRepository || null;

    this._indexer = new Indexer(
      this._invertedIndex,
      this._trie,
      this._processor,
      this._docRepo,
      this._indexRepo
    );

    this._cache = new Map();
  }

  async initialize() {
    try {
      await this._indexer.loadPersistedIndex();
      logger.info('SearchEngine initialized', this.getStats());
    } catch (err) {
      logger.warn('SearchEngine init warning', { error: err.message });
    }
  }

  async search(query, options = {}) {
    const start = Date.now();
    const page = options.page || DEFAULT_PAGE;
    const pageSize = Math.min(options.pageSize || DEFAULT_PAGE_SIZE, MAX_RESULTS);

    const cacheKey = `${query}::${page}::${pageSize}`;
    const cached = this._getCache(cacheKey);
    if (cached) return cached;

    try {
      const parsed = this._queryParser.parse(query);
      let results;

      if (parsed.type === 'phrase' && parsed.phrases.length > 0) {
        results = await this._searchPhrase(parsed, options);
      } else if (parsed.type === 'boolean') {
        results = await this._searchBoolean(parsed, options);
      } else if (parsed.type === 'fuzzy') {
        results = await this._searchFuzzy(parsed, options);
      } else {
        results = this._searchSimple(parsed.terms);
      }

      const filtered = results.filter((r) => r.score >= MIN_SCORE_THRESHOLD);

      filtered.sort((a, b) => b.score - a.score);
      const totalHits = filtered.length;
      const offset = (page - 1) * pageSize;
      const paginated = filtered.slice(offset, offset + pageSize);

      const response = {
        results: paginated,
        totalHits,
        took: Date.now() - start,
        page,
        pageSize,
      };

      this._setCache(cacheKey, response);
      return response;
    } catch (err) {
      logger.error('Search error', { query, error: err.message });
      throw err;
    }
  }

  async autocomplete(prefix, limit = AUTOCOMPLETE_LIMIT) {
    if (!prefix || prefix.trim().length === 0) return [];
    const normalized = this._processor.normalize(prefix);
    const stemmed = this._processor.stem(normalized.split(' ').pop());
    return this._trie.getSuggestions(stemmed, limit);
  }

  async suggest(query) {
    const parsed = this._queryParser.parse(query);
    const suggestions = [];
    for (const term of parsed.terms.slice(0, 3)) {
      const stemmed = this._processor.stem(term.toLowerCase());
      const matches = this._trie.getSuggestions(stemmed, 3);
      for (const m of matches) {
        if (m.word !== stemmed) suggestions.push(m.word);
      }
    }
    return [...new Set(suggestions)].slice(0, 10);
  }

  async indexDocument(document) {
    this._cache.clear();
    return this._indexer.indexDocument(document);
  }

  async removeDocument(docId) {
    this._cache.clear();
    return this._indexer.removeDocument(docId);
  }

  getStats() {
    return {
      ...this._indexer.getIndexStats(),
      cacheSize: this._cache.size,
    };
  }

  // ─── Search Variants ──────────────────────────────────────────────────────

  _searchSimple(terms) {    if (!terms || terms.length === 0) return [];

    const stemmedTerms = terms.map((t) => this._processor.stem(t.toLowerCase()));
    const candidateSet = new Set();

    for (const term of stemmedTerms) {
      for (const { docId } of this._invertedIndex.search(term)) {
        candidateSet.add(docId);
      }
    }

    const totalDocs = this._invertedIndex.documentCount;
    const ranked = this._ranker.rank(
      Array.from(candidateSet),
      stemmedTerms,
      this._invertedIndex,
      totalDocs
    );
    return ranked;
  }

  async _searchBoolean(parsed) {
    const { must, mustNot, should, phrases } = parsed;
    const processor = this._processor;

    const stemMust = must.map((t) => processor.stem(t.toLowerCase()));
    const stemMustNot = mustNot.map((t) => processor.stem(t.toLowerCase()));
    const stemShould = should.map((t) => processor.stem(t.toLowerCase()));

    let candidates = null;

    for (const term of stemMust) {
      const docIds = new Set(this._invertedIndex.search(term).map((r) => r.docId));
      if (candidates === null) {
        candidates = docIds;
      } else {
        for (const id of candidates) {
          if (!docIds.has(id)) candidates.delete(id);
        }
      }
    }

    if (phrases && phrases.length > 0) {
      for (const phrase of phrases) {
        const tokens = processor.process(phrase).tokens;
        const phraseDocIds = new Set(this._invertedIndex.phraseSearch(tokens));
        if (candidates === null) {
          candidates = phraseDocIds;
        } else {
          for (const id of candidates) {
            if (!phraseDocIds.has(id)) candidates.delete(id);
          }
        }
      }
    }

    for (const term of stemShould) {
      const docIds = this._invertedIndex.search(term).map((r) => r.docId);
      if (candidates === null) {
        candidates = new Set(docIds);
      } else {
        for (const id of docIds) candidates.add(id);
      }
    }

    if (candidates === null) candidates = new Set();

    for (const term of stemMustNot) {
      for (const { docId } of this._invertedIndex.search(term)) {
        candidates.delete(docId);
      }
    }

    const allTerms = [...stemMust, ...stemShould];
    return this._ranker.rank(
      Array.from(candidates),
      allTerms,
      this._invertedIndex,
      this._invertedIndex.documentCount
    );
  }

  async _searchPhrase(parsed) {
    const results = [];
    for (const phrase of parsed.phrases) {
      const tokens = this._processor.process(phrase).tokens;
      const docIds = this._invertedIndex.phraseSearch(tokens);
      const ranked = this._ranker.rank(
        docIds,
        tokens,
        this._invertedIndex,
        this._invertedIndex.documentCount
      );
      results.push(...ranked);
    }
    if (parsed.terms.length > 0) {
      results.push(...this._searchSimple(parsed.terms));
    }
    const seen = new Set();
    return results.filter((r) => {
      if (seen.has(r.docId)) return false;
      seen.add(r.docId);
      return true;
    });
  }

  async _searchFuzzy(parsed) {
    const suggestions = [];
    for (const term of parsed.fuzzy) {
      const stemmed = this._processor.stem(term.toLowerCase());
      const matches = this._trie.getSuggestions(stemmed, 10);
      for (const { word } of matches) {
        for (const { docId } of this._invertedIndex.search(word)) {
          suggestions.push({ docId, score: 0.5 });
        }
      }
    }
    const seen = new Set();
    return suggestions.filter((r) => {
      if (seen.has(r.docId)) return false;
      seen.add(r.docId);
      return true;
    });
  }

  // ─── Cache ────────────────────────────────────────────────────────────────

  _getCache(key) {    const entry = this._cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiry) {
      this._cache.delete(key);
      return null;
    }
    return entry.value;
  }

  _setCache(key, value) {
    if (this._cache.size >= CACHE_MAX_SIZE) {
      const firstKey = this._cache.keys().next().value;
      this._cache.delete(firstKey);
    }
    this._cache.set(key, { value, expiry: Date.now() + CACHE_TTL });
  }
}

module.exports = SearchEngine;
