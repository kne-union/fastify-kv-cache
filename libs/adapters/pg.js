'use strict';

class PgAdapter {
  constructor(pool, namespace, maxSize, tableName) {
    this.pool = pool;
    this.ns = namespace;
    this.maxSize = maxSize;
    this.tableName = tableName;
  }

  async get(key) {
    const r = await this.pool.query(
      `UPDATE ${this.tableName}
       SET hits = hits + 1
       WHERE namespace = $1
         AND key = $2
         AND (expires_at IS NULL OR expires_at > now())
       RETURNING value`,
      [this.ns, key]
    );
    return r.rows[0]?.value ?? null;
  }

  async set(key, value, ttl) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const v = JSON.stringify(value);
      const size = Buffer.byteLength(v);

      await client.query(
        `
        INSERT INTO ${this.tableName} (namespace, key, value, size, expires_at)
        VALUES ($1,$2,$3,$4,
          CASE WHEN $5::int IS NULL THEN NULL ELSE now() + ($5||'s')::interval END
        )
        ON CONFLICT (namespace, key)
        DO UPDATE SET
          value = EXCLUDED.value,
          size = EXCLUDED.size,
          updated_at = now(),
          expires_at = EXCLUDED.expires_at
        `,
        [this.ns, key, v, size, ttl]
      );

      if (this.maxSize) {
        await client.query(
          `
          DELETE FROM ${this.tableName}
          WHERE namespace = $1
            AND (SELECT sum(size) FROM ${this.tableName} WHERE namespace = $1) > $2
          ORDER BY updated_at ASC
          LIMIT 100
          `,
          [this.ns, this.maxSize]
        );
      }

      await client.query('COMMIT');
    } finally {
      client.release();
    }
  }

  async del(key) {
    await this.pool.query(`DELETE FROM ${this.tableName} WHERE namespace = $1 AND key = $2`, [this.ns, key]);
  }

  // 依赖 (namespace, key) 主键：并发 INSERT 时只有一方写入或覆盖已过期记录，其余拿不到 RETURNING 行
  async acquire(key, value, ttl) {
    const v = JSON.stringify(value);
    const r = await this.pool.query(
      `
      INSERT INTO ${this.tableName} (namespace, key, value, size, expires_at)
      VALUES ($1,$2,$3,$4, now() + ($5::int||'s')::interval)
      ON CONFLICT (namespace, key)
      DO UPDATE SET
        value = EXCLUDED.value,
        size = EXCLUDED.size,
        updated_at = now(),
        expires_at = EXCLUDED.expires_at
      WHERE ${this.tableName}.expires_at IS NOT NULL AND ${this.tableName}.expires_at <= now()
      RETURNING key
      `,
      [this.ns, key, v, Buffer.byteLength(v), ttl]
    );
    return r.rows.length > 0;
  }
}

module.exports = PgAdapter;
