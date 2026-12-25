# 会员、注册与订阅 PRD（草案）

> 状态：**M1/M2/M3 已实现（组织工作台、席位增购申请、开票申请、管理员审批）**。本文把 `apps/site` 官网文案里已经对外承诺的注册、试用、授权与订阅规则整理成可落地的需求，
> 并记录与当前实现的差距。凡标「官网原文」的条目是对外已写出的承诺，改文案前先改这里。
>
> 最近核对：`apps/site`（`pricing`、`features`、`about`、`lib/entry-points.ts`）与 `supabase/migrations` 至 `20261219190000`。
> 决策记录见 §11。

## 1. 背景与目标

官网把 ZENTRIX 描述成「注册即得 7 天试用、按平台订阅、不按角色收费」的产品，但后端目前只有管理员开号，
没有试用、授权、订阅或计费逻辑。本 PRD 定义从「管理员开号」走向「自助注册 + 授权」的最小闭环。

**目标**

1. 访客可以从官网「免费注册试用」进入自助注册，自动获得 7 天标准授权。
2. 老师可以生成注册 Key，学员凭 Key 注册并入班。
3. 授权（试用 / 标准 / 专业 / 组织）能限制账号数与功能（主要是管理端）。
4. 到期与取消行为与官网 FAQ 一致：不自动扣费、不自动续费、已付周期用满。

**非目标（本期不做）**

- 课程市场、卖课、导流（官网「我们不做的三件事」）。
- 自动续费 / 绑定支付方式的订阅。
- 按角色分别收费（明确反对）。
- 上线在线支付网关：本期只留支付 Provider 适配器接口 + 人工默认实现（ManualProvider），后续接自己的 Provider（最早爱发电，见 §6.5）。

## 2. 与现状的差距

| 项         | 官网承诺                                               | 现状                                                                  | 差距                                                             |
| ---------- | ------------------------------------------------------ | --------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 自助注册   | 注册即试用 7 天                                        | 三端注册页「暂未开放自主注册」，`AuthRegisterForm` 无 action 时不提交 | 需要注册路由 + action                                            |
| 多身份     | 一个账号可同时是学员/老师/管理员                       | `profiles.role` 是**单值**枚举 `app_role`，RLS 全部按单角色判定       | **模型冲突**，需改为角色集合或授权表                             |
| 注册 Key   | 老师生成 Key，学员用它注册进班                         | 不存在 `registration_keys` 之类表                                     | 新建表 + RPC + 教师端页面                                        |
| 试用       | 7 天标准授权，1 老师 + 7 学员                          | 不存在 trial / 到期概念                                               | 新建试用记录与容量校验                                           |
| 套餐与价格 | 标准 49/490、专业 99/990、组织询价                     | 仅官网文案常量 `pricing-plans.tsx`                                    | 套餐无服务端表示，纯 UI                                          |
| 账号上限   | 标准 8、专业 16、组织按人数                            | 无任何人数上限                                                        | 需要在创建/邀请处做闸门                                          |
| 管理端功能 | 专业授权 / 组织专业包含                                | 管理端对所有 admin 开放                                               | 需要按授权做功能门                                               |
| 入口       | 登录→教师端；注册→`NEXT_PUBLIC_SIGNUP_URL`，否则教师端 | `signupUrl` 落下后是「联系管理员」死路                                | 注册路由就绪后配置该变量（见 `deployment-env.md`，目前尚未列出） |
| 计费/发票  | 不走自助，邮件联系                                     | 官网列 `contactEmails`                                                | 可保持人工                                                       |

## 3. 术语

- **账号**：`profiles` 一行，对应 Supabase Auth 用户。
- **角色**：学员（student）/ 教师（teacher）/ 组织管理员（admin）/ 平台运维（console）。官网“管理员”对应组织层与平台层两种权限，不是账号类型。
- **授权（entitlement）**：绑定到账号或组织的一组权益与容量上限（试用 / 标准 / 专业 / 组织标准 / 组织专业）。
- **订阅（subscription）**：一次授权的时间区间与付费方式（月付 / 年付 / 人工开通）。
- **注册 Key**：教师为某个班级生成的一次性/限次凭证，学员注册时携带，用于确定身份与班级。
- **组织**：按账号数统一付费的租户（学校、机构、教研组），由管理员集中管理账号。

## 4. 账号与身份模型

1. 账号永远只有一个，注册后即拥有**学员**基础身份（或按注册入口决定主动作身份）。
2. 角色是权限集合，可叠加：同一账号可同时是学员、老师、管理员（官网 FAQ #2 / `about`）。
3. 授权绑定在**账号**上（个人）或**组织**上（组织订阅）；角色切换不改变授权，也不重复计费。
4. 账号被加入组织后，其占用组织的一个账号席位；**教师、管理员、学员各占 1 席；账号停用或被移出组织即释放席位**（已拍板）。
5. 现有 `profiles.role` 单值枚举**本期一并改造**（已拍板）：
    - 采用方案 A：新增 `user_roles` 关联表，迁移期保留 `profiles.role` 作主角色兼容字段；
    - 角色集合可叠加，RLS 判定改为查询角色集合。

> 该模型改动会波及 `private.is_active_admin()` / `has_class_role()` 等全部 RLS 判定与 `rpc-catalog.md` 登记，需单独立项。

## 5. 注册流程

### 5.1 访客自助注册（老师）

1. 官网「免费注册试用」→ `NEXT_PUBLIC_SIGNUP_URL`（目标：教师端注册路由）。
2. 填写用户名（3–40，`[a-zA-Z0-9._-]`）、显示名、密码（8–256，两次确认），**并完成邮箱验证**（已拍板；需调整 `DISABLE_SIGNUP` / `ENABLE_EMAIL_AUTOCONFIRM` 并配置 SMTP，见 §10）。
3. 创建账号 → 自动建立 7 天标准试用授权（`trial`），记录 `started_at`、`expires_at`；每个邮箱/账号仅可试用一次。
4. 引导进入教师端，提示剩余试用天数与容量上限（1 位老师 + 7 名学员）。
5. 不收集支付方式，不触发任何扣费（官网原文）。
6. 注册接口按 IP/设备限流（已拍板）。

### 5.2 学员凭 Key 注册

1. 教师端：选择班级 → 生成注册 Key（可设有效期、可使用次数；默认绑定该班）。
2. 学员在学员端注册页填写用户名、密码 + 注册 Key。
3. 校验 Key 有效 → 创建账号（角色含 student）→ 建立 `class_memberships` 有效行 → 自动入班。
4. Key 失效/超次/被撤销：**拒绝并明确报错，不创建账号、不入班**（已拍板，区分处理）。
5. 若 Key 所属班级的老师授权已过期：**允许入班，但随班级处于只读状态**（可查看、不可新增，已拍板）。

### 5.3 管理员开号（保留路径）

- 管理端继续可手动创建账号并分配角色/组织，用于组织客户与试点，不依赖自助流程。

## 6. 授权、套餐与价格

### 6.1 个人订阅（官网原文）

| 套餐     | 月付   | 年付（按 10 个月） | 账号上限 | 权益                                                                    |
| -------- | ------ | ------------------ | -------- | ----------------------------------------------------------------------- |
| 标准授权 | ¥49/月 | ¥490/年（省 ¥98）  | 8        | 全平台功能、不限课程与班级、Notebook 实训/自动测试/批改、截止时间与学情 |
| 专业授权 | ¥99/月 | ¥990/年（省 ¥198） | 16       | 标准全部 + 管理端（多教师与班级管理）、课程审核与发布流程、审计记录     |

- 年付折合：标准 ¥41/月、专业 ¥83/月（四舍五入显示）。
- 月付随时可停；年付到期不自动续费；已付周期用满。

### 6.2 组织订阅

| 套餐     | 计价                                   | 权益                                                                              |
| -------- | -------------------------------------- | --------------------------------------------------------------------------------- |
| 组织标准 | 按账号数报价（老师/管理员/学员各计 1） | 功能同个人标准；账号数无固定上限；统一付费与开票；可按学期/学年结算；账号集中管理 |
| 组织专业 | 按账号数报价                           | 个人专业全部 + 多教师共用班级与课程、审核发布、审计与账号集中管理                 |

- 不提供自助下单，询价与开合同走邮件（`contactEmails`）；管理员在后台人工开通并设定到期日、席位上限。

### 6.3 试用

| 项         | 值（官网原文）                                                                                                                                                                 |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 时长       | 7 天，从注册成功起算                                                                                                                                                           |
| 内容       | 标准授权全部功能                                                                                                                                                               |
| 容量       | 最多 1 位老师 + 7 名学员                                                                                                                                                       |
| 到期       | 不自动扣费、不自动续费；**到期后转只读**：可登录查看既有内容，禁止新建/邀请/提交/运行                                                                                          |
| 自助转付费 | 本期人工开通；预留支付 Provider 适配器接口，见 §6.5                                                                                                                            |
| 防滥用     | 邮箱验证（Supabase SMTP 已配置）+ 注册限流 5 次/小时/IP（默认 20 的 25%）；**试用执行配额为默认值 25%**：并发 1（默认 4）、每日 10 次（默认 40）、单次运行 15 秒（默认 60 秒） |
| 币种       | 仅人民币；数据库预留 `currency` 字段，不做多区域定价                                                                                                                           |

### 6.4 权益矩阵（产品实现草案）

| 能力                 | 试用           | 标准 | 专业 | 组织标准 | 组织专业 |
| -------------------- | -------------- | ---- | ---- | -------- | -------- |
| 课程/班级/提交/批改  | ✅             | ✅   | ✅   | ✅       | ✅       |
| 账号席位上限         | 8（1 师 7 生） | 8    | 16   | 按合同   | 按合同   |
| 管理端（多教师管理） | ❌             | ❌   | ✅   | ❌       | ✅       |
| 课程审核与发布流程   | ❌             | ❌   | ✅   | ❌       | ✅       |
| 审计记录             | ❌             | ❌   | ✅   | ❌       | ✅       |
| 组织集中账号管理     | ❌             | ❌   | ❌   | ✅       | ✅       |

> 容量口径已定：席位总数含管理员（教师/管理员/学员各 1 席），停用或移出组织即释放；试用为 1 师 + 7 生共 8 席，标准 8 席、专业 16 席。

### 6.5 支付 Provider 接口（已拍板：适配器接口 + 人工默认）

- 定义 `PaymentProvider` 适配器接口：创建订单、校验/解析回调、查询订单状态。
- 后台内置 `ManualProvider`：管理员确认收款后开通/续期，不依赖外部支付。
- 预留通用 Webhook 回调端点与订单表（`provider`, `external_order_id`），后续接爱发电只需新增一个 Provider 实现与回调映射。
- 不保存银行卡等支付方式，不做自动扣款与自动续费。

## 7. 生命周期与状态机

```text
trial ──(7 天到期)──▶ expired
  └──(人工开通付费)──▶ active ──(到期/退订)──▶ expired ──(续期)──▶ active
组织授权：active ──(合同到期)──▶ expired（管理端可续期或延长宽限）
```

- 每个账号/组织在任一时刻只应用一条生效授权：**组织优先，个人订阅暂停**（暂停到期日、不重复计费），离开组织后恢复个人授权（已拍板）。
- 到期后限制（已拍板）：**只读**——可登录、可查看既有课程/提交/反馈，不可新建班级或课程、不可邀请、不可提交作业、不可运行 Notebook。
- 取消：月付「随时可以停，已付周期继续用到结束」；年付不自动续。
- 价格含税，不支持退款（已拍板）。

## 8. 数据模型草案

> 命名与 RLS 遵循 `docs/dev/system-api/database.md` 约定；新增表/函数需同步登记到 `database.md` 与 `rpc-catalog.md`。

| 表                     | 关键字段                                                                                                                                                                                                                                                        | 说明                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `plans`                | `code`, `name`, `tier(standard/pro)`, `price_monthly`, `price_yearly`, `currency`, `seat_limit`                                                                                                                                                                 | 套餐字典，价格以分为单位，`currency` 预留（仅 CNY）          |
| `subscriptions`        | `id`, `owner_type(account/organization)`, `owner_id`, `plan_code`, `status(trial/active/paused/expired/cancelled)`, `billing_cycle(monthly/yearly/manual)`, `started_at`, `current_period_end`, `paused_remaining_days`, `source(self_service/manual/provider)` | 个人/组织授权与订阅合一，`paused` 用于组织优先时暂停个人订阅 |
| `payment_orders`       | `id`, `subscription_id`, `provider(manual/afdian/...)`, `external_order_id`, `amount_cents`, `status`, `paid_at`                                                                                                                                                | 订单与回调幂等；`provider` 走适配器                          |
| `trial_grants`         | `id`, `user_id`, `plan_code`, `started_at`, `expires_at`, `fingerprint(email/device)`                                                                                                                                                                           | 每个邮箱/账号仅一次试用，防重复注册                          |
| `organizations`        | `id`, `name`, `seat_limit`, `billing_contact`                                                                                                                                                                                                                   | 组织租户；账号通过 `organization_members` 加入               |
| `organization_members` | `organization_id`, `user_id`, `seat_occupied_at`                                                                                                                                                                                                                | 席位统计来源                                                 |
| `registration_keys`    | `id`, `class_id`, `created_by`, `key_hash`（或明文短码 + 索引）, `max_uses`, `used_count`, `expires_at`, `revoked_at`                                                                                                                                           | 学员注册 Key                                                 |
| `user_roles`           | `user_id`, `role`, `granted_at`, `granted_by`                                                                                                                                                                                                                   | 多角色方案 A                                                 |
| `audit_events`         | 复用既有审计表                                                                                                                                                                                                                                                  | 订阅变更、Key 生成/撤销、人工开通记审计                      |

- 席位校验：个人订阅按「授权 owner 关联账号数」；组织按有效 `organization_members` 数。
- 授权判定函数建议：`private.entitlement_has(p_feature text)` 或按套餐编码查询，供 RLS 与 API 共用。
- 订阅到期由定时任务（无 cron 时可惰性判定：读取时比较 `current_period_end` 与 `now()`）更新状态。

## 9. 接口与页面清单

**site（只改文案/配置，不含业务逻辑）**

- 配置 `NEXT_PUBLIC_SIGNUP_URL` 指向新注册路由（并补入 `docs/dev/deployment-env.md`）。
- 文案与套餐常量以本文为准；价格变动同步 `components/pricing-plans.tsx` 与 `app/pricing/page.tsx`。

**教师端 / 学员端**

- 注册路由与 action（替代当前「暂未开放」提示）：`/auth/register`（老师自助）与 `/auth/register?key=...`（学员）。
- 教师端班级页：生成/查看/撤销注册 Key，显示已用次数与有效期。
- 全站显示当前授权状态条：试用剩余天数 / 当前套餐 / 席位占用；到期提示（不显示支付按钮，先显示联系邮件）。

**管理端**

- 账号列表增加：角色集合编辑、授权套餐、到期日、所属组织。
- 组织管理：创建组织、设定席位上限与到期日、成员增减。
- 人工开通/续期/取消订阅（写审计）。
- 可选：Key 审计视图。

**API（`apps/api`）**

- `POST /auth/register`（或经 Supabase Auth + 服务端建 profile）
- `POST /registration-keys`、`POST /registration-keys/:id/revoke`、`POST /register/with-key`
- `GET /entitlements/me`（或并入会话信息）
- 管理员：`POST /admin/subscriptions`、`PATCH /admin/subscriptions/:id`（含暂停/恢复个人订阅）
- 支付：`POST /payments/orders`、`POST /payments/webhook/:provider`（Provider 适配器路由）
- 所有涉及席位的创建/邀请路径增加上限校验，超限返回明确业务错误（如 `55000` + 文案）。
- 执行入口按授权读取配额（试用账号降低并发/时长/次数）。

## 10. 非功能与合规

- **不自动扣费**：不保存支付方式，不做自动续费定时扣款；年付到期仅提醒。
- **权限**：注册 Key 视为凭证，落库建议哈希或短码限速；生成/撤销需教师身份。
- **审计**：授权与席位变更、Key 操作、组织成员变更入审计（管理端专业/组织专业可见）。
- **防滥用**：注册需邮箱验证（Supabase SMTP 已配置），按 IP/设备限流 5 次/小时/IP（默认 20 的 25%）；同一邮箱/账号仅一次试用；试用账号执行配额为默认值的 25%：并发 1（默认 2 的 25% 向上取整）、每日 10 次（默认 40）、单次运行 15 秒（默认 60 秒）。
- **到期**：只读降级；调度任务/惰性判定将过期订阅置 `expired`。
- **数据**：组织订阅下账号数据归属与转移规则；账号离开组织后授权降级行为。
- **文档同步**：迁移需更新 `docs/dev/system-api/*`。

## 11. 决策记录

### 已拍板

| #   | 决策                | 结论                                                                                                             |
| --- | ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 1   | 多角色模型          | 本期一并改造，采用 `user_roles` 关联表，保留 `profiles.role` 主角色兼容字段                                      |
| 2   | 试用防滥用          | 邮箱验证 + 注册接口 IP/设备限流；每个邮箱/账号仅一次试用                                                         |
| 3   | 到期后权限          | 只读：可查看既有内容，不可新建/邀请/提交/运行                                                                    |
| 4   | Key 与授权过期      | 区分处理：Key 失效/超次/撤销→拒绝且不建号；教师授权过期→允许入班但只读                                           |
| 5   | 个人 + 组织授权并存 | 组织优先，个人订阅暂停（到期日顺延保留），离开组织后恢复                                                         |
| 6   | 席位口径            | 含管理员（教师/管理员/学员各 1 席），停用或移出组织即释放                                                        |
| 7   | 支付与开通          | 定义 `PaymentProvider` 适配器接口 + 内置 `ManualProvider`（管理员确认收款）；后续自接 Provider（最早爱发电）     |
| 8   | 价格与退款          | 含税展示价，不支持退款，可随时取消续费                                                                           |
| 9   | 币种                | 仅人民币，数据库预留 `currency` 字段                                                                             |
| 10  | 试用执行资源        | 试用账号降配额：并发 1（默认 2 向上取整）、每日 10 次（默认 40）、单次运行 15 秒（默认 60 秒），均为默认值的 25% |
| 11  | 注册限流            | 5 次/小时/IP（默认 20 次/小时/IP 的 25%）                                                                        |
| 12  | 邮件通道            | Supabase SMTP 已配置；开放自助注册时只需调整 `DISABLE_SIGNUP` / `ENABLE_EMAIL_AUTOCONFIRM` 并启用邮箱确认        |

### 仍待补充（不阻塞开工）

- **爱发电映射**：接入时再定外部订单与套餐/周期的映射及回调解密方式（适配器边界已留好）。
- **组织合同/发票**：保持人工邮件流程，合同模板与抬头信息在 M3 前补。

## 12. 里程碑建议

| 阶段                | 范围                                                                                                                                                                           | 验收                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| **M0 试点（人工）** | 管理端手动开号 + 组织席位上限 + 到期日字段（含审计）                                                                                                                           | 管理员能为一组账号设定订阅与到期；超席位无法新增                                  |
| **M1 试用 + Key**   | 多角色模型改造、自助注册（含邮箱验证）、7 天试用自动发放、注册 Key 入班、试用容量与执行配额硬校验                                                                              | 新访客从官网点「免费注册试用」完成注册并在 7 天内带 7 名学员；第 8 名被拒并有提示 |
| **M2 自助转付费**   | `PaymentProvider` 适配器 + `ManualProvider`、个人月度/年度订阅下单、到期/取消只读降级、续期（已实现：`20261220120000_subscriptions_and_payments` + API + 管理端/教师端页面）   | 月付可停、年付不自动续；到期后转只读；后续新增 Provider 不改业务代码              |
| **M3 组织自助**     | 组织工作台、席位自助增购、统一开票申请、组织优先暂停个人订阅（已实现：`20261224190000_organization_workbench_requests` + `apps/admin` `/portal` 工作台 + `apps/console` 审批） | 组织可查看席位与到期日，管理员人工开票                                            |

M1 前需先完成：调整 Supabase Auth 开放注册与邮箱确认开关（SMTP 已配置，见 `deployment-env.md`）。官网无需改文案——多角色承诺由 M1 实现兑现。

## 13. 参考

- 官网文案：`apps/site/app/pricing/page.tsx`、`apps/site/components/pricing-plans.tsx`、`apps/site/app/features/page.tsx`、`apps/site/app/about/page.tsx`、`apps/site/app/page.tsx`、`apps/site/lib/entry-points.ts`
- 现状系统接口：`docs/dev/system-api/`（账号/角色见 `database.md`、`auth-and-session.md`）
- 部署与 Supabase Auth 配置：`docs/dev/deployment-env.md`

## 14. M1 实现记录

- 数据库：`supabase/migrations/20261221090000_m1_registration_trial_multirole.sql`（`profiles.email`、`user_roles` + 触发器、`trial_grants`、`subscription_members`、`registration_keys`、`registration_rate_limits`、`execution_runs.max_runtime_seconds`；多角色化 RLS 辅助函数与 `get_my_profile()` 返回 `roles[]`）。
- 注册/登录分两种模式（主站 Tab 切换）：
    - **统一账户**：只能通过注册 Key 注册，不填邮箱；Auth 自动维护 `username@app.zentrix` 并以 `email_confirm: true` 创建；`profiles.email` 为 NULL。
    - **开放账户**：必须填写真实邮箱，不能填写注册 Key；邮箱确认前先存 `pending_registrations`，确认后首次登录完成开户。
    - **注册不激活角色**：注册只创建账号（`profiles.role_activated=false` + `role_activations`），登录/注册后进入主站 `/auth/roles` 角色选择页，确认激活学员（校验 Key、占席位并入班）或教师（发放 7 天试用）后才获得 `user_roles` 并进入子站。
    - 登录：统一账户用用户名（合成邮箱），开放账户用注册邮箱，二者互不混用；保留域 `@app.zentrix` 禁止公开注册。
- 注册 Key：教师端「我的班级」生成/撤销/查看，API `GET/POST /v1/teacher/registration-keys`、`POST /v1/teacher/registration-keys/:keyId/revoke`。
- 试用配额：并发 1（默认 2 向上取整）、每日 10 次（默认 40）、Notebook 单次运行 15 秒（默认 60 秒）；到期转只读由 `assertWritable` 与惰性到期判定共同保证。
- 多角色：`profiles.role` 保留主角色，`user_roles` 记录全部角色；`get_my_profile()` 返回 `roles[]`，API 路由与四端会话检查均按角色集合判定；角色语义为 `student`/`teacher`/`admin`（组织管理员）/`console`（平台运维，`20261225120000` + `20261225120100` 迁移）；管理端用户管理弹窗可修改角色（记录审计）。
- 待后续：席位释放仅记录在 `subscription_members.removed_at`（移出班级/停用账号释放待接入）；组织席位/SMTP 实发验证需在部署环境开启后回归。

## 15. 2026-12-24 补齐记录（`20261224170000_entitlement_seats_and_organizations.sql`）

- 到期/取消/无订阅 fail-closed：`loadEntitlement` 与 `get_my_entitlement()` 纳入 `expired/cancelled` 订阅；无订阅账号默认只读，不再回落 legacy 可写。
- 席位释放：停用账号、移出班级时释放 `subscription_members` / `organization_members` 席位；管理员直接加学员入班也校验并占用席位。
- 组织：新增管理端组织管理（创建/编辑、席位上限、成员增删、组织订阅授予/续期）；组织订阅生效时自动暂停成员个人订阅，失效/离组后恢复并顺延剩余天数。新增 `/portal/organizations` 与 `GET/POST /v1/admin/organizations`、`PUT /v1/admin/organizations/:orgId/members`。
- 功能门：平台运维端接口要求 `console` 角色（历史 `admin_console` 门已移除）；非 `console` 角色调用课程审核/系统设置接口时仍分别校验 `course_review` / `audit_log`。
- 授权展示：`Entitlement` 增加 `seatsUsed` / `daysRemaining` / `pauseReason`；教师设置页显示席位占用与剩余天数，学员个人中心新增授权卡片；教师/学员门户顶部增加 7 天内到期提醒和只读联系邮箱。
- 注册运维：新增 `POST /v1/auth/resend-confirmation` 与 `/auth/resend-confirmation` 页面（开放账户重发确认邮件）。
- 仍未做：组织自助工作台/席位自助增购/统一开票申请（M3）、忘记密码重置流程、注册 Key 哈希存储、以及 `pending_registrations` 定期清理任务。

## 16. M3 实现记录

- 数据库 `20261224190000_organization_workbench_requests.sql`：`organization_members.is_manager`（移除成员自动清除）、`organization_requests` 表、`admin_set_organization_manager`、`organization_manager_create_request`、`admin_resolve_organization_request` RPC。
- 组织工作台放在独立组织管理端 `apps/admin`（`/portal`）：展示组织席位/订阅/到期日/成员/申请记录；角色 `admin` 的组织管理员可按 Tab 提交席位增购申请与统一开票申请。
- 平台运维端 `apps/console` 的 `/portal/organizations` 增加：组织管理员设置（同步授予/展示 `admin` 角色）、成员管理员标记展示、组织申请列表与审批（通过/拒绝 + 备注）。
- API：`GET /v1/organization/workbench`、`POST /v1/organization/workbench/requests`、`PUT /v1/admin/organizations/:orgId/managers`、`POST /v1/admin/organizations/requests/:requestId/resolve`；`GET /v1/admin/organizations` 返回 `requests` 与成员 `isManager`。
- 仍未做：忘记密码自助重置、注册 Key 哈希存储、`pending_registrations` 定时清理任务；组织合同模板仍走人工邮件。
