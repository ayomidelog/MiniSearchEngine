'use strict';

const { query } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

class DocumentRepository {
  async save(document) {
    const id = document.id || uuidv4();
    const { title = null, body = null, url = null, heading = null, metadata = {} } = document;
    const result = await query(
      `INSERT INTO documents (id, title, body, url, heading, metadata, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         body = EXCLUDED.body,
         url = EXCLUDED.url,
         heading = EXCLUDED.heading,
         metadata = EXCLUDED.metadata,
         updated_at = NOW()
       RETURNING *`,
      [id, title, body, url, heading, JSON.stringify(metadata)]
    );
    return result.rows[0];
  }

  async findById(id) {
    const result = await query('SELECT * FROM documents WHERE id = $1', [id]);
    return result.rows[0] || null;
  }

  async findByIds(ids) {
    if (!ids || ids.length === 0) return [];
    const result = await query(
      'SELECT * FROM documents WHERE id = ANY($1::text[])',
      [ids]
    );
    return result.rows;
  }

  async update(id, updates) {
    const fields = [];
    const values = [];
    let idx = 1;

    for (const [key, value] of Object.entries(updates)) {
      if (['title', 'body', 'url', 'heading', 'metadata'].includes(key)) {
        fields.push(`${key} = $${idx++}`);
        values.push(key === 'metadata' ? JSON.stringify(value) : value);
      }
    }

    if (fields.length === 0) return this.findById(id);

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const result = await query(
      `UPDATE documents SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
      values
    );
    return result.rows[0] || null;
  }

  async delete(id) {
    const result = await query('DELETE FROM documents WHERE id = $1', [id]);
    return result.rowCount > 0;
  }

  async count() {
    const result = await query('SELECT COUNT(*) AS cnt FROM documents');
    return parseInt(result.rows[0].cnt, 10);
  }

  async findAll(options = {}) {
    const page = options.page || 1;
    const pageSize = options.pageSize || 10;
    const offset = (page - 1) * pageSize;

    const [rowsResult, countResult] = await Promise.all([
      query('SELECT * FROM documents ORDER BY created_at DESC LIMIT $1 OFFSET $2', [pageSize, offset]),
      query('SELECT COUNT(*) AS cnt FROM documents'),
    ]);

    return {
      rows: rowsResult.rows,
      total: parseInt(countResult.rows[0].cnt, 10),
    };
  }

  async search(queryText) {
    const result = await query(
      `SELECT *, ts_rank(search_vector, plainto_tsquery('english', $1)) AS rank
       FROM documents
       WHERE search_vector @@ plainto_tsquery('english', $1)
       ORDER BY rank DESC
       LIMIT 50`,
      [queryText]
    );
    return result.rows;
  }

  async saveMetadata(docId, metadata) {
    await query(
      `UPDATE documents SET metadata = metadata || $2::jsonb, updated_at = NOW() WHERE id = $1`,
      [docId, JSON.stringify(metadata)]
    );
  }
}

module.exports = DocumentRepository;
