'use strict';

module.exports = {
  BATCH_SIZE: 1000,
  INDEX_BATCH_SIZE: 500,

  MAX_RESULTS: parseInt(process.env.MAX_RESULTS || '10', 10),
  MAX_RESULTS_LIMIT: 100,
  MIN_SCORE_THRESHOLD: parseFloat(process.env.MIN_SCORE_THRESHOLD || '0.01'),
  AUTOCOMPLETE_LIMIT: parseInt(process.env.AUTOCOMPLETE_LIMIT || '10', 10),

  BM25_K1: 1.2,
  BM25_B: 0.75,
  TITLE_BOOST: 3.0,
  HEADING_BOOST: 2.0,
  BODY_BOOST: 1.0,

  CACHE_TTL: parseInt(process.env.CACHE_TTL || '300', 10) * 1000,
  CACHE_MAX_SIZE: 1000,

  MIN_TOKEN_LENGTH: 2,
  MAX_TOKEN_LENGTH: 100,
  NGRAM_SIZES: [2],

  DEFAULT_PAGE: 1,
  DEFAULT_PAGE_SIZE: 10,

  MAX_SUGGESTIONS: 20,
  MAX_POSITIONS_STORED: 100,

  FIELDS: {
    TITLE: 'title',
    BODY: 'body',
    HEADING: 'heading',
    URL: 'url',
  },
};
