'use strict';

const MinHeap = require('../data-structures/MinHeap');
const TFIDFCalculator = require('../indexing/TFIDFCalculator');
const { TITLE_BOOST, HEADING_BOOST, BODY_BOOST } = require('../config/constants');

const calculator = new TFIDFCalculator();

const FIELD_BOOST_MAP = {
  title: TITLE_BOOST,
  heading: HEADING_BOOST,
  body: BODY_BOOST,
};

class Ranker {
  rank(candidates, queryTerms, invertedIndex, documentCount, options = {}) {
    const scoredDocs = [];

    for (const docId of candidates) {
      let score = calculator.scoreDocument(docId, queryTerms, invertedIndex, documentCount);

      const fieldBoost = this._computeFieldBoostForDoc(docId, queryTerms, invertedIndex);
      score *= fieldBoost;

      const posBoost = this._computeProximityBoostForDoc(docId, queryTerms, invertedIndex);
      score *= posBoost;

      scoredDocs.push({ docId, score });
    }

    const { k } = options;
    const topK = k ? this.getTopK(scoredDocs, k) : scoredDocs;
    return topK;
  }

  getTopK(scoredDocs, k) {
    const comparator = (a, b) => a.score - b.score;
    const heap = new MinHeap(comparator);

    for (const doc of scoredDocs) {
      if (heap.size < k) {
        heap.push(doc);
      } else if (heap.peek() && doc.score > heap.peek().score) {
        heap.pop();
        heap.push(doc);
      }
    }

    const result = [];
    while (!heap.isEmpty()) {
      result.unshift(heap.pop());
    }
    return result;
  }

  applyBoosts(scores, boostFactors) {
    const boosted = new Map();
    for (const [docId, score] of scores) {
      const boost = boostFactors.get(docId) || 1.0;
      boosted.set(docId, score * boost);
    }
    return boosted;
  }

  computePositionBoost(positions) {
    if (!positions || positions.length === 0) return 1.0;
    const earliest = Math.min(...positions);
    return 1 + 1 / (earliest + 1);
  }

  computeFieldBoost(fields) {
    if (!fields || fields.length === 0) return BODY_BOOST;
    let boost = 1.0;
    for (const field of fields) {
      const fieldBoost = FIELD_BOOST_MAP[field] || BODY_BOOST;
      if (fieldBoost > boost) boost = fieldBoost;
    }
    return boost;
  }

  normalize(scores) {
    if (scores.size === 0) return scores;
    const values = Array.from(scores.values());
    const maxScore = Math.max(...values);
    if (maxScore === 0) return scores;

    const normalized = new Map();
    for (const [docId, score] of scores) {
      normalized.set(docId, score / maxScore);
    }
    return normalized;
  }

  // ─── Private ────────────────────────────────────────────────────────────────

  _computeFieldBoostForDoc(docId, queryTerms, invertedIndex) {
    let maxBoost = 1.0;
    for (const term of queryTerms) {
      const postings = invertedIndex.getPostingsList(term);
      if (!postings || !postings.has(docId)) continue;
      const entry = postings.get(docId);
      const boost = this.computeFieldBoost(entry.fields);
      if (boost > maxBoost) maxBoost = boost;
    }
    return maxBoost;
  }

  _computeProximityBoostForDoc(docId, queryTerms, invertedIndex) {
    if (queryTerms.length <= 1) return 1.0;
    let totalBoost = 1.0;
    for (const term of queryTerms) {
      const postings = invertedIndex.getPostingsList(term);
      if (!postings || !postings.has(docId)) continue;
      const entry = postings.get(docId);
      totalBoost += this.computePositionBoost(entry.positions) - 1;
    }
    return totalBoost;
  }
}

module.exports = Ranker;
