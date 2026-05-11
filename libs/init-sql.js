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

async function initDatabase(pool, tableName = 'kv_cache') {
  await pool.query(getInitSQL(tableName));
}

module.exports = {
  initSQL: getInitSQL(),
  getInitSQL,
  initDatabase
};
