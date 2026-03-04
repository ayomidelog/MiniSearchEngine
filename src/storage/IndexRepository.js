'use strict';

const { query } = require('../config/database');
const logger = require('../utils/logger');

class IndexRepository {
  async saveIndexSnapshot(termData) {
    const value = JSON.stringify(termData);
    await query(
      `INSERT INTO index_metadata (key, value, updated_at)
       VALUES ('inverted_index_snapshot', $1, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [value]
    );
    logger.info('Index snapshot saved');
  }

  async loadIndexSnapshot() {
    const result = await query(
      `SELECT value FROM index_metadata WHERE key = 'inverted_index_snapshot'`
    );
    if (!result.rows[0]) return null;
    try {
      return JSON.parse(result.rows[0].value);
    } catch {
      return null;
    }
  }

  async saveTermDocumentEntry(term, docId, data) {
    await query(
      `INSERT INTO term_document_index (term, doc_id, tf, positions, fields, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (term, doc_id) DO UPDATE SET
         tf = EXCLUDED.tf,
         positions = EXCLUDED.positions,
         fields = EXCLUDED.fields,
         updated_at = NOW()`,
      [term, docId, data.tf, data.positions, data.fields]
    );
  }

  async loadAllTerms() {
    const result = await query(
      'SELECT term, doc_id, tf, positions, fields FROM term_document_index ORDER BY term'
    );
    return result.rows;
  }

  async deleteDocumentEntries(docId) {
    await query('DELETE FROM term_document_index WHERE doc_id = $1', [docId]);
    logger.debug('Deleted index entries', { docId });
  }

  async getIndexStats() {
    const [termResult, docResult, metaResult] = await Promise.all([
      query('SELECT COUNT(DISTINCT term) AS cnt FROM term_document_index'),
      query('SELECT COUNT(DISTINCT doc_id) AS cnt FROM term_document_index'),
      query(`SELECT updated_at FROM index_metadata WHERE key = 'inverted_index_snapshot'`),
    ]);

    return {
      termCount: parseInt(termResult.rows[0]?.cnt || '0', 10),
      docCount: parseInt(docResult.rows[0]?.cnt || '0', 10),
      lastUpdated: metaResult.rows[0]?.updated_at || null,
    };
  }

  async saveSearchLog(query_text, results, took) {
    try {
      await query(
        'INSERT INTO search_logs (query, result_count, took_ms) VALUES ($1, $2, $3)',
        [query_text, results?.totalHits || 0, took || 0]
      );
    } catch (err) {
      logger.warn('Failed to save search log', { error: err.message });
    }
  }

  async getSearchAnalytics(days = 7) {
    const result = await query(
      `SELECT query, COUNT(*) AS count, AVG(took_ms)::int AS avg_took
       FROM search_logs
       WHERE created_at >= NOW() - ($1 * INTERVAL '1 day')
       GROUP BY query
       ORDER BY count DESC
       LIMIT 100`,
      [days]
    );
    return result.rows;
  }
}

module.exports = IndexRepository;
