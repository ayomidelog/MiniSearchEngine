'use strict';

const natural = require('natural');
let removeStopwords;
try {
  const stopwordModule = require('stopword');
  removeStopwords = stopwordModule.removeStopwords || stopwordModule.default || stopwordModule;
} catch {
  removeStopwords = (tokens) => tokens;
}

const { PorterStemmer } = natural;
const { MIN_TOKEN_LENGTH, MAX_TOKEN_LENGTH } = require('../config/constants');

const SPECIAL_CHARS_REGEX = /[^a-z0-9\s]/g;
const WHITESPACE_REGEX = /\s+/g;

class DocumentProcessor {
  process(text, field = 'body') {
    const normalized = this.normalize(text);
    const rawTokens = this.tokenize(normalized);
    const filtered = this.removeStopWords(rawTokens);
    const stemmed = filtered.map((t) => this.stem(t));
    const valid = stemmed.filter(
      (t) => t.length >= MIN_TOKEN_LENGTH && t.length <= MAX_TOKEN_LENGTH
    );

    const termFrequencies = new Map();
    for (const token of valid) {
      termFrequencies.set(token, (termFrequencies.get(token) || 0) + 1);
    }

    return {
      tokens: valid,
      termFrequencies,
      uniqueTerms: new Set(valid),
    };
  }

  tokenize(text) {
    if (!text || typeof text !== 'string') return [];
    return text.split(WHITESPACE_REGEX).filter(Boolean);
  }

  removeStopWords(tokens) {
    if (!tokens || tokens.length === 0) return [];
    try {
      const result = removeStopwords(tokens);
      return Array.isArray(result) ? result : tokens;
    } catch {
      return tokens;
    }
  }

  stem(token) {
    if (!token) return '';
    try {
      return PorterStemmer.stem(token);
    } catch {
      return token;
    }
  }

  normalize(text) {
    if (!text || typeof text !== 'string') return '';
    return text.toLowerCase().replace(SPECIAL_CHARS_REGEX, ' ').replace(WHITESPACE_REGEX, ' ').trim();
  }

  extractNgrams(tokens, n) {
    if (!tokens || tokens.length < n) return [];
    const ngrams = [];
    for (let i = 0; i <= tokens.length - n; i++) {
      ngrams.push(tokens.slice(i, i + n).join(' '));
    }
    return ngrams;
  }

  getTermPositions(tokens) {
    const positions = new Map();
    tokens.forEach((token, index) => {
      if (!positions.has(token)) {
        positions.set(token, []);
      }
      positions.get(token).push(index);
    });
    return positions;
  }

  isStopWord(word) {
    if (!word) return false;
    const filtered = this.removeStopWords([word]);
    return filtered.length === 0;
  }
}

module.exports = DocumentProcessor;
