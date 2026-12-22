'use strict';

class RedisAdapter {
  constructor(redis, namespace) {
    this.redis = redis;
    this.prefix = `${namespace}:`;
  }

  _key(k) {
    return this.prefix + k;
  }

  async get(key) {
    const v = await this.redis.get(this._key(key));
    return v ? JSON.parse(v) : null;
  }

  async set(key, value, ttl) {
    const v = JSON.stringify(value);
    if (ttl) {
      await this.redis.set(this._key(key), v, 'EX', ttl);
    } else {
      await this.redis.set(this._key(key), v);
    }
  }

  async del(key) {
    await this.redis.del(this._key(key));
  }

  async acquire(key, value, ttl) {
    const r = await this.redis.set(this._key(key), JSON.stringify(value), 'EX', ttl, 'NX');
    return r === 'OK';
  }
}

module.exports = RedisAdapter;
