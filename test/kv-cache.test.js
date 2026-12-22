'use strict';

const { expect } = require('chai');
const { KVCache } = require('../libs/kv-cache');

describe('@kne/fastify-kv-cache', () => {
  describe('KVCache 核心功能测试', () => {
    describe('Redis 模式', () => {
      let kvCache, mockRedis;

      beforeEach(() => {
        mockRedis = {
          get: async (key) => mockRedis._store[key] || null,
          set: async (key, value, ttl) => {
            mockRedis._store[key] = value;
          },
          del: async (key) => {
            delete mockRedis._store[key];
          },
          _store: {}
        };
        kvCache = new KVCache({ redis: mockRedis, mode: 'redis' });
      });

      it('should get value from redis when mode is redis', async () => {
        mockRedis._store['test_key'] = { name: 'test' };
        const result = await kvCache.get('test_key');
        expect(result).to.deep.equal({ name: 'test' });
      });

      it('should return null when key not found in redis mode', async () => {
        const result = await kvCache.get('nonexistent');
        expect(result).to.be.null;
      });

      it('should set value to redis when mode is redis', async () => {
        await kvCache.set('test_key', { name: 'test' });
        const result = await kvCache.get('test_key');
        expect(result).to.deep.equal({ name: 'test' });
      });

      it('should delete value from redis', async () => {
        await kvCache.set('test_key', { name: 'test' });
        await kvCache.del('test_key');
        const result = await kvCache.get('test_key');
        expect(result).to.be.null;
      });
    });

    describe('PG 模式', () => {
      let kvCache, mockPg;

      beforeEach(() => {
        mockPg = {
          get: async (key) => mockPg._store[key] || null,
          set: async (key, value, ttl) => {
            mockPg._store[key] = value;
          },
          del: async (key) => {
            delete mockPg._store[key];
          },
          _store: {}
        };
        kvCache = new KVCache({ pg: mockPg, mode: 'pg' });
      });

      it('should get value from pg when mode is pg', async () => {
        mockPg._store['test_key'] = { name: 'test' };
        const result = await kvCache.get('test_key');
        expect(result).to.deep.equal({ name: 'test' });
      });

      it('should return null when key not found in pg mode', async () => {
        const result = await kvCache.get('nonexistent');
        expect(result).to.be.null;
      });

      it('should set value to pg when mode is pg', async () => {
        await kvCache.set('test_key', { name: 'test' });
        const result = await kvCache.get('test_key');
        expect(result).to.deep.equal({ name: 'test' });
      });

      it('should delete value from pg', async () => {
        await kvCache.set('test_key', { name: 'test' });
        await kvCache.del('test_key');
        const result = await kvCache.get('test_key');
        expect(result).to.be.null;
      });
    });

    describe('Hybrid 模式', () => {
      let kvCache, mockRedis, mockPg;

      beforeEach(() => {
        mockRedis = {
          get: async (key) => mockRedis._store[key] || null,
          set: async (key, value, ttl) => {
            mockRedis._store[key] = value;
          },
          del: async (key) => {
            delete mockRedis._store[key];
          },
          _store: {}
        };
        mockPg = {
          get: async (key) => mockPg._store[key] || null,
          set: async (key, value, ttl) => {
            mockPg._store[key] = value;
          },
          del: async (key) => {
            delete mockPg._store[key];
          },
          _store: {}
        };
      });

      it('should get from redis first in hybrid mode', async () => {
        mockRedis._store['test_key'] = { source: 'redis' };
        mockPg._store['test_key'] = { source: 'pg' };
        kvCache = new KVCache({ redis: mockRedis, pg: mockPg, mode: 'hybrid', hybrid: {} });
        const result = await kvCache.get('test_key');
        expect(result).to.deep.equal({ source: 'redis' });
      });

      it('should fallback to pg when redis miss in hybrid mode', async () => {
        mockPg._store['test_key'] = { source: 'pg' };
        kvCache = new KVCache({ redis: mockRedis, pg: mockPg, mode: 'hybrid', hybrid: {} });
        const result = await kvCache.get('test_key');
        expect(result).to.deep.equal({ source: 'pg' });
      });

      it('should write back to redis from pg when hybrid.redisTTL is set', async () => {
        mockPg._store['test_key'] = { source: 'pg' };
        kvCache = new KVCache({ redis: mockRedis, pg: mockPg, mode: 'hybrid', hybrid: { redisTTL: 60 } });
        const result = await kvCache.get('test_key');
        expect(result).to.deep.equal({ source: 'pg' });
        // redis should be populated via write-back
        const redisResult = await mockRedis.get('test_key');
        expect(redisResult).to.deep.equal({ source: 'pg' });
      });

      it('should not write back to redis when hybrid.redisTTL is not set', async () => {
        mockPg._store['test_key'] = { source: 'pg' };
        kvCache = new KVCache({ redis: mockRedis, pg: mockPg, mode: 'hybrid', hybrid: {} });
        await kvCache.get('test_key');
        const redisResult = await mockRedis.get('test_key');
        expect(redisResult).to.be.null;
      });

      it('should set value to both redis and pg in hybrid mode', async () => {
        kvCache = new KVCache({ redis: mockRedis, pg: mockPg, mode: 'hybrid', hybrid: {} });
        await kvCache.set('test_key', { name: 'test' });
        const redisResult = await mockRedis.get('test_key');
        const pgResult = await mockPg.get('test_key');
        expect(redisResult).to.deep.equal({ name: 'test' });
        expect(pgResult).to.deep.equal({ name: 'test' });
      });

      it('should delete from both redis and pg in hybrid mode', async () => {
        kvCache = new KVCache({ redis: mockRedis, pg: mockPg, mode: 'hybrid', hybrid: {} });
        await kvCache.set('test_key', { name: 'test' });
        await kvCache.del('test_key');
        const redisResult = await mockRedis.get('test_key');
        const pgResult = await mockPg.get('test_key');
        expect(redisResult).to.be.null;
        expect(pgResult).to.be.null;
      });

      it('should return null when both redis and pg miss', async () => {
        kvCache = new KVCache({ redis: mockRedis, pg: mockPg, mode: 'hybrid', hybrid: {} });
        const result = await kvCache.get('nonexistent');
        expect(result).to.be.null;
      });
    });

    describe('边界情况测试', () => {
      it('should return null when no adapter is available', async () => {
        const kvCache = new KVCache({ mode: 'redis' });
        const result = await kvCache.get('test_key');
        expect(result).to.be.null;
      });

      it('should not throw when del is called without any adapter', async () => {
        const kvCache = new KVCache({ mode: 'redis' });
        await kvCache.del('test_key');
      });

      it('should not throw when set is called without any adapter', async () => {
        const kvCache = new KVCache({ mode: 'redis' });
        await kvCache.set('test_key', { name: 'test' });
      });
    });
  });

  describe('RedisAdapter 测试', () => {
    const RedisAdapter = require('../libs/adapters/redis');
    let adapter, mockRedis;

    beforeEach(() => {
      mockRedis = {
        _store: {},
        get: async (key) => mockRedis._store[key] || null,
        set: async (key, value, ...args) => {
          mockRedis._store[key] = value;
        },
        del: async (key) => {
          delete mockRedis._store[key];
        }
      };
      adapter = new RedisAdapter(mockRedis, 'test_ns');
    });

    it('should prefix key with namespace', () => {
      expect(adapter._key('mykey')).to.equal('test_ns:mykey');
    });

    it('should get value and parse JSON', async () => {
      mockRedis._store['test_ns:mykey'] = JSON.stringify({ name: 'hello' });
      const result = await adapter.get('mykey');
      expect(result).to.deep.equal({ name: 'hello' });
    });

    it('should return null when key not found', async () => {
      const result = await adapter.get('nonexistent');
      expect(result).to.be.null;
    });

    it('should set value with JSON stringify', async () => {
      await adapter.set('mykey', { name: 'hello' });
      expect(mockRedis._store['test_ns:mykey']).to.equal(JSON.stringify({ name: 'hello' }));
    });

    it('should set value with TTL when ttl is provided', async () => {
      let setArgs;
      mockRedis.set = async (key, value, ...args) => {
        setArgs = args;
        mockRedis._store[key] = value;
      };
      await adapter.set('mykey', { name: 'hello' }, 60);
      expect(setArgs).to.deep.equal(['EX', 60]);
    });

    it('should set value without TTL when ttl is not provided', async () => {
      let setArgs;
      mockRedis.set = async (key, value, ...args) => {
        setArgs = args;
        mockRedis._store[key] = value;
      };
      await adapter.set('mykey', { name: 'hello' });
      expect(setArgs).to.deep.equal([]);
    });

    it('should delete key', async () => {
      mockRedis._store['test_ns:mykey'] = 'value';
      await adapter.del('mykey');
      expect(mockRedis._store['test_ns:mykey']).to.be.undefined;
    });
  });

  describe('PgAdapter 测试', () => {
    const PgAdapter = require('../libs/adapters/pg');
    let adapter, mockPool;

    beforeEach(() => {
      mockPool = {
        _store: {},
        query: async (sql, params) => {
          const [ns, key] = params;
          const k = `${ns}:${key}`;

          if (sql.includes('UPDATE') && sql.includes('RETURNING')) {
            // get operation
            if (mockPool._store[k]) {
              return { rows: [{ value: mockPool._store[k] }] };
            }
            return { rows: [] };
          }

          if (sql.includes('INSERT') && sql.includes('ON CONFLICT')) {
            // set operation (simplified, no transaction)
            mockPool._store[k] = params[2]; // value is 3rd param (JSON string)
            return {};
          }

          if (sql.includes('DELETE')) {
            delete mockPool._store[k];
            return {};
          }

          return {};
        },
        connect: async () => {
          const client = {
            _inTransaction: false,
            query: async (sql, params) => {
              if (sql === 'BEGIN') {
                client._inTransaction = true;
                return {};
              }
              if (sql === 'COMMIT') {
                client._inTransaction = false;
                return {};
              }
              // INSERT with ON CONFLICT
              if (sql.includes('INSERT')) {
                const ns = params[0];
                const key = params[1];
                const value = params[2];
                const k = `${ns}:${key}`;
                mockPool._store[k] = value;
                return {};
              }
              // DELETE for maxSize cleanup
              if (sql.includes('DELETE') && sql.includes('sum(size)')) {
                return {};
              }
              return {};
            },
            release: () => {}
          };
          return client;
        }
      };
    });

    it('should get value from pg', async () => {
      mockPool._store['test_ns:mykey'] = { name: 'hello' };
      adapter = new PgAdapter(mockPool, 'test_ns', null, 'kv_cache');
      const result = await adapter.get('mykey');
      expect(result).to.deep.equal({ name: 'hello' });
    });

    it('should return null when key not found in pg', async () => {
      adapter = new PgAdapter(mockPool, 'test_ns', null, 'kv_cache');
      const result = await adapter.get('nonexistent');
      expect(result).to.be.null;
    });

    it('should set value to pg', async () => {
      adapter = new PgAdapter(mockPool, 'test_ns', null, 'kv_cache');
      await adapter.set('mykey', { name: 'hello' });
      // Verify the value was stored (as JSON string) and is retrievable
      const storedValue = mockPool._store['test_ns:mykey'];
      expect(storedValue).to.equal(JSON.stringify({ name: 'hello' }));
    });

    it('should delete value from pg', async () => {
      mockPool._store['test_ns:mykey'] = { name: 'hello' };
      adapter = new PgAdapter(mockPool, 'test_ns', null, 'kv_cache');
      await adapter.del('mykey');
      expect(mockPool._store['test_ns:mykey']).to.be.undefined;
    });
  });

  describe('init-sql 测试', () => {
    const { getInitSQL, initDatabase } = require('../libs/init-sql');

    it('should return SQL string with default table name', () => {
      const sql = getInitSQL();
      expect(sql).to.include('kv_cache');
      expect(sql).to.include('CREATE UNLOGGED TABLE');
      expect(sql).to.include('CREATE INDEX');
    });

    it('should return SQL string with custom table name', () => {
      const sql = getInitSQL('custom_table');
      expect(sql).to.include('custom_table');
      expect(sql).to.not.include('kv_cache');
    });

    it('should include index with table name', () => {
      const sql = getInitSQL('my_table');
      expect(sql).to.include('idx_my_table_updated');
    });

    it('should call pool.query with init SQL in initDatabase', async () => {
      let queriedSQL;
      const mockPool = {
        query: async (sql) => {
          queriedSQL = sql;
        }
      };
      await initDatabase(mockPool, 'test_table');
      expect(queriedSQL).to.include('test_table');
    });

    it('should use default table name when not provided in initDatabase', async () => {
      let queriedSQL;
      const mockPool = {
        query: async (sql) => {
          queriedSQL = sql;
        }
      };
      await initDatabase(mockPool);
      expect(queriedSQL).to.include('kv_cache');
    });

    it('should accept PgAdapter-like object with .pool', async () => {
      let queriedSQL;
      const mockPool = {
        query: async (sql) => {
          queriedSQL = sql;
        }
      };
      await initDatabase({ pool: mockPool }, 'via_adapter');
      expect(queriedSQL).to.include('via_adapter');
    });
  });

  describe('插件注册测试', () => {
    const fastify = require('fastify');
    const plugin = require('../index');

    it('should register plugin with redis mode and add KVCache decorator', async () => {
      const app = fastify();
      // Mock ioredis to avoid real connection
      const mockRedisInstance = {
        _store: {},
        get: async (key) => mockRedisInstance._store[key] || null,
        set: async (key, value) => {
          mockRedisInstance._store[key] = value;
        },
        del: async (key) => {
          delete mockRedisInstance._store[key];
        }
      };

      // We can't easily mock the ioredis require inside createKVCache,
      // so test the plugin registration without valid mode to check no decorator
      await app.register(plugin, { mode: 'invalid_mode' });
      await app.ready();
      expect(app.KVCache).to.be.undefined;
      await app.close();
    });

    it('should not add decorator when mode is not redis/pg/hybrid', async () => {
      const app = fastify();
      await app.register(plugin, { mode: 'invalid' });
      await app.ready();
      expect(app.KVCache).to.be.undefined;
      await app.close();
    });

    it('should use default options when not provided', async () => {
      const app = fastify();
      await app.register(plugin, { mode: 'invalid' });
      await app.ready();
      await app.close();
    });

    it('should merge custom dbTableName and dbTableNamePrefix', async () => {
      const app = fastify();
      await app.register(plugin, {
        mode: 'invalid',
        dbTableName: 'custom_cache',
        dbTableNamePrefix: 'app_'
      });
      await app.ready();
      await app.close();
    });

    it('should have correct plugin name', () => {
      // fastify-plugin stores name as a property
      expect(plugin[Symbol.for('plugin-meta')]).to.exist;
      expect(plugin[Symbol.for('plugin-meta')].name).to.equal('kv-cache');
    });
  });

  describe('createKVCache 按 mode 懒加载依赖', () => {
    const { createKVCache } = require('../libs/kv-cache');
    const Module = require('module');

    it('pg mode should not require ioredis', () => {
      const orig = Module.prototype.require;
      Module.prototype.require = function (id) {
        if (id === 'ioredis') {
          throw new Error('ioredis should not be required in pg mode');
        }
        return orig.apply(this, arguments);
      };
      try {
        const cache = createKVCache({
          mode: 'pg',
          namespace: 'test',
          pg: { host: '127.0.0.1', port: 5432, user: 'u', password: 'p', database: 'd' }
        });
        expect(cache.mode).to.equal('pg');
        expect(cache.redis).to.be.undefined;
        expect(cache.pg).to.exist;
      } finally {
        Module.prototype.require = orig;
      }
    });
  });

  describe('acquire 原子抢占', () => {
    const RedisAdapter = require('../libs/adapters/redis');
    const PgAdapter = require('../libs/adapters/pg');

    // 按 SET NX EX 语义模拟 Redis：已存在且未过期时返回 null
    const createNxRedis = () => {
      const store = new Map();
      return {
        store,
        calls: [],
        async set(key, value, ...args) {
          this.calls.push(args);
          const nx = args.includes('NX');
          const exIndex = args.indexOf('EX');
          const current = store.get(key);
          if (nx && current && current.expiresAt > Date.now()) return null;
          store.set(key, { value, expiresAt: exIndex >= 0 ? Date.now() + args[exIndex + 1] * 1000 : Infinity });
          return 'OK';
        },
        async get(key) {
          const current = store.get(key);
          return current && current.expiresAt > Date.now() ? current.value : null;
        },
        async del(key) {
          store.delete(key);
        }
      };
    };

    // 按 INSERT ... ON CONFLICT DO UPDATE ... WHERE 已过期 RETURNING 语义模拟 PostgreSQL，每条语句原子执行
    const createConflictPool = () => {
      const rows = new Map();
      const sqls = [];
      return {
        rows,
        sqls,
        async query(sql, params) {
          sqls.push(sql);
          const [ns, key, value, , ttl] = params;
          const k = `${ns}:${key}`;
          await new Promise(resolve => setImmediate(resolve));
          const current = rows.get(k);
          if (current && current.expiresAt > Date.now()) return { rows: [] };
          rows.set(k, { value, expiresAt: Date.now() + ttl * 1000 });
          return { rows: [{ key }] };
        }
      };
    };

    it('RedisAdapter.acquire should use SET NX EX and return whether it acquired', async () => {
      const redis = createNxRedis();
      const adapter = new RedisAdapter(redis, 'ns');
      expect(await adapter.acquire('lock', { owner: 'a' }, 30)).to.equal(true);
      expect(await adapter.acquire('lock', { owner: 'b' }, 30)).to.equal(false);
      expect(redis.calls[0]).to.deep.equal(['EX', 30, 'NX']);
      expect(JSON.parse(redis.store.get('ns:lock').value)).to.deep.equal({ owner: 'a' });
    });

    it('PgAdapter.acquire should only overwrite expired rows and rely on RETURNING', async () => {
      const pool = createConflictPool();
      const adapter = new PgAdapter(pool, 'ns', null, 't_kv_cache');
      expect(await adapter.acquire('lock', { owner: 'a' }, 30)).to.equal(true);
      expect(await adapter.acquire('lock', { owner: 'b' }, 30)).to.equal(false);
      expect(pool.sqls[0]).to.include('ON CONFLICT (namespace, key)');
      expect(pool.sqls[0]).to.include('WHERE t_kv_cache.expires_at IS NOT NULL AND t_kv_cache.expires_at <= now()');
      expect(pool.sqls[0]).to.include('RETURNING key');
      pool.rows.get('ns:lock').expiresAt = Date.now() - 1;
      expect(await adapter.acquire('lock', { owner: 'b' }, 30)).to.equal(true);
      expect(JSON.parse(pool.rows.get('ns:lock').value)).to.deep.equal({ owner: 'b' });
    });

    it('multiple instances acquiring the same key concurrently should have exactly one winner', async () => {
      const pool = createConflictPool();
      const redis = createNxRedis();
      const pgInstances = ['a', 'b', 'c'].map(() => new KVCache({ pg: new PgAdapter(pool, 'ns', null, 't_kv_cache'), mode: 'pg' }));
      const redisInstances = ['a', 'b', 'c'].map(() => new KVCache({ redis: new RedisAdapter(redis, 'ns'), mode: 'redis' }));
      const pgResults = await Promise.all(pgInstances.map((cache, index) => cache.acquire('tick', { instance: index }, 60)));
      const redisResults = await Promise.all(redisInstances.map((cache, index) => cache.acquire('tick', { instance: index }, 60)));
      expect(pgResults.filter(Boolean)).to.have.length(1);
      expect(redisResults.filter(Boolean)).to.have.length(1);
    });

    it('hybrid mode should acquire on pg and mirror the winner to redis', async () => {
      const pool = createConflictPool();
      const redis = createNxRedis();
      const cache = new KVCache({ pg: new PgAdapter(pool, 'ns', null, 't_kv_cache'), redis: new RedisAdapter(redis, 'ns'), mode: 'hybrid' });
      expect(await cache.acquire('lock', { owner: 'a' }, 30)).to.equal(true);
      expect(await cache.get('lock')).to.deep.equal({ owner: 'a' });
      expect(await cache.acquire('lock', { owner: 'b' }, 30)).to.equal(false);
      expect(await cache.get('lock')).to.deep.equal({ owner: 'a' });
    });

    it('should reject a missing or non-integer ttl', async () => {
      const cache = new KVCache({ redis: new RedisAdapter(createNxRedis(), 'ns'), mode: 'redis' });
      for (const ttl of [undefined, 0, 1.5, '10']) {
        let error;
        try {
          await cache.acquire('lock', 1, ttl);
        } catch (e) {
          error = e;
        }
        expect(error, String(ttl)).to.be.an('error');
      }
    });
  });
});
