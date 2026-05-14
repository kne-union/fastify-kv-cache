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
        dbTableNamePrefix: 't_',
        syncDB: false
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

      fastify.addHook('onReady', async () => {
        if (options.mode === 'pg' || options.mode === 'hybrid') {
          if (!options.syncDB) {
            console.warn(`没有开启数据库同步，请自行执行sql:
            -------
            ${KVCache.initSQL}
            -------
            `);
          }
          //检查数据库是否初始化
          await KVCache.initDatabase(KVCache.pg, tableName);
        }
      });

      fastify.decorate('KVCache', KVCache);
    }
  },
  {
    name: 'kv-cache'
  }
);
