# API 设计

## 基础数据

- `GET /api/stores`：门店列表。
- `GET /api/services`：项目列表。
- `GET /api/technicians?storeId=`：技师列表。

## 推荐与预约

- `POST /api/recommendations`
  - 入参：`storeId`、`painPoints`、`budgetLevel`、`availableMinutes`
  - 出参：推荐项目列表，包含 `serviceId`、`score`、`reason`

- `POST /api/appointments`
  - 入参：用户信息、问卷、选择的项目、预约时间
  - 出参：增长层预约 ID、Easy!Appointments 预约 ID、状态

## 门店后台

- `GET /api/staff/appointments/today?storeId=`
- `PATCH /api/staff/appointments/:id/status`
- `PATCH /api/staff/appointments/:id/service-record`

## 评价

- `POST /api/reviews`
- `GET /api/reviews`

## 标签与复购

- `GET /api/customers/:id/tags`
- `GET /api/followups?status=pending`
- `PATCH /api/followups/:id`

## 看板

- `GET /api/dashboard?storeId=`

