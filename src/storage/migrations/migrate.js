'use strict';

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool } = require('../../config/database');
const logger = require('../../utils/logger');

async function migrate() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf-8');

  const client = await pool.connect();
  try {
    logger.info('Running database migrations…');
    await client.query(sql);
    logger.info('Migrations completed successfully');
  } catch (err) {
    logger.error('Migration failed', { error: err.message });
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate().catch((err) => {
  console.error('Migration error:', err.message);
  process.exit(1);
});
