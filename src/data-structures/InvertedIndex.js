'use strict';

class InvertedIndex {
  constructor() {
    this._index = new Map();
    this._docTerms = new Map();
    this._documentCount = 0;
  }

  get size() {
    return this._index.size;
  }

  get documentCount() {
    return this._documentCount;
  }

  addDocument(docId, terms) {
    // Remove existing entries for this docId first (handles re-indexing)
    if (this._docTerms.has(docId)) {
      this.removeDocument(docId);
    }

    this._documentCount++;
    this._docTerms.set(docId, new Set());

    for (const { term, position, field } of terms) {
      if (!term) continue;

      if (!this._index.has(term)) {
        this._index.set(term, new Map());
      }

      const postings = this._index.get(term);
      if (!postings.has(docId)) {
        postings.set(docId, { tf: 0, positions: [], fields: [] });
      }

      const entry = postings.get(docId);
      entry.tf++;
      if (position !== undefined && position !== null) {
        entry.positions.push(position);
      }
      if (field && !entry.fields.includes(field)) {
        entry.fields.push(field);
      }

      this._docTerms.get(docId).add(term);
    }
  }

  removeDocument(docId) {
    const terms = this._docTerms.get(docId);
    if (!terms) return;

    for (const term of terms) {
      const postings = this._index.get(term);
      if (postings) {
        postings.delete(docId);
        if (postings.size === 0) {
          this._index.delete(term);
        }
      }
    }

    this._docTerms.delete(docId);
    this._documentCount = Math.max(0, this._documentCount - 1);
  }

  getPostingsList(term) {
    return this._index.get(term) || null;
  }

  getDocumentFrequency(term) {
    const postings = this._index.get(term);
    return postings ? postings.size : 0;
  }

  getTermFrequency(term, docId) {
    const postings = this._index.get(term);
    if (!postings) return 0;
    const entry = postings.get(docId);
    return entry ? entry.tf : 0;
  }

  search(term) {
    const postings = this._index.get(term);
    if (!postings) return [];
    const results = [];
    for (const [docId, data] of postings) {
      results.push({ docId, tf: data.tf, positions: data.positions, fields: data.fields });
    }
    return results;
  }

  phraseSearch(terms) {
    if (!terms || terms.length === 0) return [];
    if (terms.length === 1) {
      return this.search(terms[0]).map((r) => r.docId);
    }

    const firstPostings = this._index.get(terms[0]);
    if (!firstPostings) return [];

    const candidateDocIds = new Set(firstPostings.keys());

    for (let i = 1; i < terms.length; i++) {
      const postings = this._index.get(terms[i]);
      if (!postings) return [];
      for (const docId of candidateDocIds) {
        if (!postings.has(docId)) {
          candidateDocIds.delete(docId);
        }
      }
    }

    const positionSets = new Map(); // term -> Map<docId, Set<position>>
    for (let i = 1; i < terms.length; i++) {
      const termMap = new Map();
      const postings = this._index.get(terms[i]);
      for (const docId of candidateDocIds) {
        const entry = postings.get(docId);
        termMap.set(docId, new Set(entry.positions));
      }
      positionSets.set(terms[i], termMap);
    }

    const results = [];
    for (const docId of candidateDocIds) {
      const firstPositions = firstPostings.get(docId).positions;
      let matched = false;
      for (const startPos of firstPositions) {
        let consecutive = true;
        for (let i = 1; i < terms.length; i++) {
          const posSet = positionSets.get(terms[i]).get(docId);
          if (!posSet.has(startPos + i)) {
            consecutive = false;
            break;
          }
        }
        if (consecutive) {
          matched = true;
          break;
        }
      }
      if (matched) results.push(docId);
    }
    return results;
  }

  getAllTerms() {
    return Array.from(this._index.keys());
  }

  serialize() {
    const index = {};
    for (const [term, postings] of this._index) {
      index[term] = {};
      for (const [docId, data] of postings) {
        index[term][docId] = {
          tf: data.tf,
          positions: data.positions,
          fields: data.fields,
        };
      }
    }

    const docTerms = {};
    for (const [docId, terms] of this._docTerms) {
      docTerms[docId] = Array.from(terms);
    }

    return {
      index,
      docTerms,
      documentCount: this._documentCount,
    };
  }

  deserialize(data) {
    if (!data) return;
    this._index = new Map();
    this._docTerms = new Map();
    this._documentCount = data.documentCount || 0;

    for (const [term, postingsObj] of Object.entries(data.index || {})) {
      const postings = new Map();
      for (const [docId, entry] of Object.entries(postingsObj)) {
        postings.set(docId, {
          tf: entry.tf,
          positions: entry.positions || [],
          fields: entry.fields || [],
        });
      }
      this._index.set(term, postings);
    }

    for (const [docId, terms] of Object.entries(data.docTerms || {})) {
      this._docTerms.set(docId, new Set(terms));
    }
  }
}

module.exports = InvertedIndex;
