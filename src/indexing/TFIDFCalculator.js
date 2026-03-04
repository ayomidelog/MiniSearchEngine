'use strict';

const { BM25_K1, BM25_B } = require('../config/constants');

class TFIDFCalculator {
  computeTF(term, termFrequencies) {
    const count = termFrequencies instanceof Map
      ? (termFrequencies.get(term) || 0)
      : (termFrequencies[term] || 0);
    if (count === 0) return 0;
    return 1 + Math.log(count);
  }

  computeIDF(term, documentCount, documentFrequency) {
    if (documentCount === 0 || documentFrequency === 0) return 0;
    return Math.log((documentCount + 1) / (documentFrequency + 1)) + 1;
  }

  computeTFIDF(tf, idf) {
    return tf * idf;
  }

  scoreDocument(docId, queryTerms, invertedIndex, documentCount) {
    let score = 0;
    for (const term of queryTerms) {
      const tf = invertedIndex.getTermFrequency(term, docId);
      if (tf === 0) continue;
      const df = invertedIndex.getDocumentFrequency(term);
      const normTF = this.computeTF(term, new Map([[term, tf]]));
      const idf = this.computeIDF(term, documentCount, df);
      score += this.computeTFIDF(normTF, idf);
    }
    return score;
  }

  scoreDocuments(docIds, queryTerms, invertedIndex, totalDocs) {
    const scores = new Map();
    for (const docId of docIds) {
      scores.set(docId, this.scoreDocument(docId, queryTerms, invertedIndex, totalDocs));
    }
    return scores;
  }

  computeBM25(tf, idf, fieldLength, avgFieldLength, k1 = BM25_K1, b = BM25_B) {
    if (avgFieldLength === 0) return 0;
    const numerator = tf * (k1 + 1);
    const denominator = tf + k1 * (1 - b + b * (fieldLength / avgFieldLength));
    return idf * (numerator / denominator);
  }
}

module.exports = TFIDFCalculator;
