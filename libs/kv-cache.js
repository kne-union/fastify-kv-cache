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

  /** 原子抢占：key 不存在或已过期时写入并返回 true，否则返回 false；hybrid 以 PostgreSQL 为准，抢到后同步写 Redis */
  async acquire(key, value, ttl) {
    if (!Number.isInteger(ttl) || ttl < 1) {
      throw new Error('acquire 的 ttl 必须为正整数（秒）');
    }
    if (this.mode !== 'redis' && this.pg) {
      const acquired = await this.pg.acquire(key, value, ttl);
      if (acquired && this.redis) {
        await this.redis.set(key, value, ttl);
      }
      return acquired;
    }
    if (this.redis) {
      return this.redis.acquire(key, value, ttl);
    }
    return false;
  }
}

function createKVCache(options) {
  const { mode, namespace = 'default', redis: redisConfig, pg: pgConfig, hybrid = {}, tableName = 'kv_cache' } = options;

  let redisAdapter, pgAdapter;

  if (mode === 'redis' || mode === 'hybrid') {
    if (!redisConfig) {
      throw new Error('Redis configuration is required when mode is redis or hybrid');
    }
    // 仅 redis/hybrid 才加载 ioredis，纯 pg 宿主不必安装
    const Redis = require('ioredis');
    const redis = new Redis(redisConfig);
    redisAdapter = new RedisAdapter(redis, namespace);
  }

  if (mode === 'pg' || mode === 'hybrid') {
    if (!pgConfig) {
      throw new Error('PostgreSQL configuration is required when mode is pg or hybrid');
    }
    const { Pool } = require('pg');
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
