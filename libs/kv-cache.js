'use strict';

const RedisAdapter = require('./adapters/redis');
const PgAdapter = require('./adapters/pg');

class KVCache {
  constructor({ redis, pg, mode, hybrid }) {
    this.redis = redis;
    this.pg = pg;
    this.mode = mode;
    this.hybrid = hybrid;
  }

  async get(key) {
    if (this.mode === 'redis' && this.redis) {
      return this.redis.get(key);
    }

    if (this.mode === 'pg' && this.pg) {
      return this.pg.get(key);
    }

    // hybrid
    if (this.redis) {
      const v = await this.redis.get(key);
      if (v) return v;
    }

    if (this.pg) {
      const v = await this.pg.get(key);
      if (v && this.redis && this.hybrid?.redisTTL) {
        await this.redis.set(key, v, this.hybrid.redisTTL);
      }
      return v;
    }

    return null;
  }

  async set(key, value, ttl) {
    if (this.redis) {
      await this.redis.set(key, value, ttl);
    }
    if (this.pg) {
      await this.pg.set(key, value, ttl);
    }
  }

  async del(key) {
    await Promise.allSettled([this.redis?.del(key), this.pg?.del(key)]);
  }
}

function createKVCache(options) {
  const { mode, namespace = 'default', redis: redisConfig, pg: pgConfig, hybrid = {}, tableName = 'kv_cache' } = options;

  const Redis = require('ioredis');
  const { Pool } = require('pg');

  let redisAdapter, pgAdapter;

  if (mode === 'redis' || mode === 'hybrid') {
    if (!redisConfig) {
      throw new Error('Redis configuration is required when mode is redis or hybrid');
    }
    const redis = new Redis(redisConfig);
    redisAdapter = new RedisAdapter(redis, namespace);
  }

  if (mode === 'pg' || mode === 'hybrid') {
    if (!pgConfig) {
      throw new Error('PostgreSQL configuration is required when mode is pg or hybrid');
    }
    const pool = new Pool(pgConfig);
    pgAdapter = new PgAdapter(pool, namespace, hybrid?.pgMaxSize, tableName);
  }

  return new KVCache({
    redis: redisAdapter,
    pg: pgAdapter,
    mode,
    hybrid
  });
}

module.exports = {
  createKVCache,
  KVCache,
  RedisAdapter,
  PgAdapter
};
