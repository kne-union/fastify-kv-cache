### 项目概述

`@kne/fastify-kv-cache` 是一个高性能的 Fastify 键值缓存插件，支持 Redis、PostgreSQL 及混合模式，提供热冷数据分层存储能力。

### 主要特性

- **多模式存储**：支持 `redis`（纯热缓存）、`pg`（纯冷存储）、`hybrid`（热冷分层）三种模式
- **热冷分层**：混合模式下 Redis 作为热数据层，PostgreSQL 作为冷数据层，读取时自动回写热缓存
- **TTL 过期**：支持设置键值过期时间，Redis 和 PostgreSQL 均支持
- **容量管理**：PostgreSQL 模式下支持 `pgMaxSize` 容量限制，自动清理最旧数据
- **命名空间隔离**：支持多命名空间，避免不同业务间的键冲突
- **访问计数**：PostgreSQL 模式下自动记录键的访问次数（hits）
- **数据库初始化**：提供 `initSQL`、`getInitSQL`、`initDatabase` 方法，便捷完成表结构创建

### 使用场景

- 会话（Session）数据缓存
- API 响应结果缓存
- 热点数据加速访问
- 临时凭证 / Token 管理
- 分布式锁实现
- 需要持久化的键值存储
