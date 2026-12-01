'use strict';

function getInitSQL(tableName = 'kv_cache') {
  return `
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE UNLOGGED TABLE IF NOT EXISTS ${tableName} (
  namespace   TEXT NOT NULL,
  key         TEXT NOT NULL,
  value       JSONB NOT NULL,
  size        INT NOT NULL,
  hits        INT DEFAULT 0,
  expires_at  TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT now(),
  PRIMARY KEY (namespace, key)
);

CREATE INDEX IF NOT EXISTS idx_${tableName}_updated
ON ${tableName} (namespace, updated_at);
`;
}

async function initDatabase(poolOrAdapter, tableName = 'kv_cache') {
  const pool = typeof poolOrAdapter?.query === 'function' ? poolOrAdapter : poolOrAdapter?.pool;
  if (!pool || typeof pool.query !== 'function') {
    throw new Error('initDatabase 需要 pg.Pool（或带 .pool 的 PgAdapter）');
  }
  await pool.query(getInitSQL(tableName));
}

module.exports = {
  initSQL: getInitSQL(),
  getInitSQL,
  initDatabase
};
