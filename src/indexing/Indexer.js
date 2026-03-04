'use strict';

const logger = require('../utils/logger');
const { FIELDS } = require('../config/constants');

class Indexer {
  constructor(invertedIndex, trie, documentProcessor, documentRepository, indexRepository) {
    this._invertedIndex = invertedIndex;
    this._trie = trie;
    this._processor = documentProcessor;
    this._docRepo = documentRepository || null;
    this._indexRepo = indexRepository || null;
    this._docTerms = new Map();
  }

  async indexDocument(document) {
    try {
      const docId = document.id || String(Date.now());

      let savedDoc = document;
      if (this._docRepo) {
        savedDoc = await this._docRepo.save({ ...document, id: docId });
      }

      const terms = this._extractTerms(savedDoc);
      this._invertedIndex.addDocument(docId, terms);

      const seen = new Set();
      for (const { term } of terms) {
        if (!seen.has(term)) {
          this._trie.insert(term, docId);
          seen.add(term);
        }
      }
      this._docTerms.set(docId, seen);

      logger.debug('Document indexed', { docId, termCount: terms.length });
      return { docId, termCount: terms.length, success: true };
    } catch (err) {
      logger.error('Failed to index document', { error: err.message, documentId: document.id });
      return { docId: document.id, termCount: 0, success: false, error: err.message };
    }
  }

  async indexBatch(documents) {
    let indexed = 0;
    let failed = 0;
    for (const doc of documents) {
      const result = await this.indexDocument(doc);
      if (result.success) {
        indexed++;
      } else {
        failed++;
      }
    }
    logger.info('Batch indexing complete', { indexed, failed, total: documents.length });
    return { indexed, failed, total: documents.length };
  }

  async removeDocument(docId) {
    try {
      const docTerms = this._docTerms.get(docId);
      if (docTerms) {
        for (const term of docTerms) {
          this._trie.delete(term, docId);
        }
        this._docTerms.delete(docId);
      }
      this._invertedIndex.removeDocument(docId);
      if (this._docRepo) {
        await this._docRepo.delete(docId);
      }
      logger.debug('Document removed from index', { docId });
    } catch (err) {
      logger.error('Failed to remove document', { docId, error: err.message });
      throw err;
    }
  }

  async reindexDocument(docId) {
    if (!this._docRepo) throw new Error('No document repository configured');
    const doc = await this._docRepo.findById(docId);
    if (!doc) throw new Error(`Document ${docId} not found`);
    this._invertedIndex.removeDocument(docId);
    return this.indexDocument(doc);
  }

  getIndexStats() {
    return {
      termCount: this._invertedIndex.size,
      documentCount: this._invertedIndex.documentCount,
      trieSize: this._trie.size,
    };
  }

  async loadPersistedIndex() {
    if (!this._indexRepo) {
      logger.info('No index repository – skipping persisted index load');
      return;
    }
    try {
      const snapshot = await this._indexRepo.loadIndexSnapshot();
      if (snapshot) {
        const invertedData = snapshot.invertedIndex !== undefined ? snapshot.invertedIndex : snapshot;
        this._invertedIndex.deserialize(invertedData);
        if (snapshot.trie) {
          this._trie.deserialize(snapshot.trie);
        }
        logger.info('Persisted index loaded');
      }
    } catch (err) {
      logger.warn('Could not load persisted index', { error: err.message });
    }
  }

  // ─── Private ─────────────────────────────────────────────────────────────

  _extractTerms(document) {    const terms = [];
    const fieldMap = {
      [FIELDS.TITLE]: document.title,
      [FIELDS.BODY]: document.body,
      [FIELDS.HEADING]: document.heading,
    };

    for (const [field, text] of Object.entries(fieldMap)) {
      if (!text) continue;
      const { tokens } = this._processor.process(text, field);
      const positions = this._processor.getTermPositions(tokens);
      for (const [term, posArr] of positions) {
        for (const position of posArr) {
          terms.push({ term, position, field });
        }
      }
    }
    return terms;
  }
}

module.exports = Indexer;
