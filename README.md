# 平价连锁 SPA 门店增长中台 MVP

技术路线：Easy!Appointments 作为预约底座，自研增长层承接推荐、评价、标签、复购提醒和经营看板。

## 项目结构

- `backend/`：Node.js API 服务，包含 Easy!Appointments 适配器和增长层接口。
- `frontend/`：React H5，包含用户预约、评价、门店后台、复购跟进、数据看板。
- `docs/`：PRD、架构边界、API、数据库表结构。

## 本地启动

```bash
npm run install:all
npm run dev
```

默认使用内存数据，便于快速验证流程。

## 接入 Easy!Appointments

复制 `backend/.env.example` 为 `backend/.env`，配置：

```env
EA_BASE_URL=https://your-easyappointments.example.com
EA_API_TOKEN=your-token
```

未配置时，系统会使用本地模拟适配器，不影响前端演示。

## 接入 PostgreSQL

第一版 API 默认以内存数据运行，`docs/database-schema.sql` 已定义增长层业务表。正式部署时建议：

1. 创建 PostgreSQL 数据库。
2. 执行 `docs/database-schema.sql`。
3. 按 `backend/src/repositories` 的接口替换为 PostgreSQL repository。

