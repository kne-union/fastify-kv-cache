'use strict';

const fp = require('fastify-plugin');
const path = require('node:path');
const { createKVCache } = require('./libs/kv-cache');
const { getInitSQL, initDatabase } = require('./libs/init-sql');

module.exports = fp(
  async (fastify, options) => {
    options = Object.assign(
      {},
      {
        name: 'KVCache',
        dbTableName: 'kv_cache',
        dbTableNamePrefix: 't_'
      },
      options
    );

    const tableName = options.dbTableNamePrefix + options.dbTableName;

    if (options.mode === 'redis' || options.mode === 'pg' || options.mode === 'hybrid') {
      const KVCache = createKVCache({
        mode: options.mode,
        namespace: options.namespace,
        redis: options.redis,
        pg: options.pg,
        hybrid: options.hybrid,
        tableName
      });

      KVCache.initSQL = getInitSQL(tableName);
      KVCache.getInitSQL = getInitSQL;
      KVCache.initDatabase = initDatabase;

      fastify.decorate('KVCache', KVCache);
    }
  },
  {
    name: 'kv-cache'
  }
);
