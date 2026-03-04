-- Documents table
CREATE TABLE IF NOT EXISTS documents (
  id          TEXT PRIMARY KEY,
  title       TEXT,
  body        TEXT,
  url         TEXT,
  heading     TEXT,
  metadata    JSONB DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index metadata
CREATE TABLE IF NOT EXISTS index_metadata (
  key         TEXT PRIMARY KEY,
  value       TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Term -> document index (inverted index persistence)
CREATE TABLE IF NOT EXISTS term_document_index (
  term        TEXT NOT NULL,
  doc_id      TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  tf          INTEGER NOT NULL DEFAULT 1,
  positions   INTEGER[] DEFAULT '{}',
  fields      TEXT[]   DEFAULT '{}',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (term, doc_id)
);

CREATE INDEX IF NOT EXISTS idx_term_document_term ON term_document_index(term);
CREATE INDEX IF NOT EXISTS idx_term_document_doc_id ON term_document_index(doc_id);

-- Full-text search index on documents
ALTER TABLE documents
  ADD COLUMN IF NOT EXISTS search_vector TSVECTOR
    GENERATED ALWAYS AS (
      to_tsvector(
        'english',
        coalesce(title, '') || ' ' ||
        coalesce(heading, '') || ' ' ||
        coalesce(body, '')
      )
    ) STORED;

CREATE INDEX IF NOT EXISTS idx_documents_search ON documents USING GIN(search_vector);

-- Search logs / analytics
CREATE TABLE IF NOT EXISTS search_logs (
  id          BIGSERIAL PRIMARY KEY,
  query       TEXT NOT NULL,
  result_count INTEGER DEFAULT 0,
  took_ms     INTEGER DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_logs_created ON search_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_search_logs_query   ON search_logs(query);
