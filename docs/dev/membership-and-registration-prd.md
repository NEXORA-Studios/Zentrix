# 会员、注册与订阅 PRD

> 基线 HEAD `ff7bacf`（2026-12-30），迁移至 `20261228212511_scope_learning_writes_to_class_grant.sql`。M0–M3 已有代码与迁移，**不代表已部署或完成跨端验收**；部署验收清单见 [`platform-alignment-checklist.md`](./platform-alignment-checklist.md)。

## 1. 背景与目标

早期试点只有管理员开号。现在主站统一登录和注册，五个 Web 应用（主站 + 学员/教师/组织管理/平台运维四端）共享会话；平台按账号或组织订阅，不按角色分别收费。

目标：

- 访客可免费试用标准授权 7 天；教师生成班级注册 Key，学员凭 Key 注册入班。
- 套餐限制账号容量与功能；取消后已付周期用满，不自动扣费、不自动续费。
- 组织由管理员统一管理成员、席位、到期日，支持在线申请增购与开票。

非目标：课程市场、卖课、导流、按角色收费、绑定支付方式或自动续费、本期上线在线支付网关。支付只提供 Provider 接口与人工流程。

## 2. 对外承诺与实现现状

| 承诺 | 当前实现（仓库） | 待确认或验收 |
| --- | --- | --- |
| 教师激活后试用 7 天 | `server_activate_role` 对首次激活 `teacher` 发放试用（`trial_grants` + `subscriptions(source='trial')`），每邮箱一次 | SMTP 实发与重发、真实环境激活流程 |
| 多身份、统一计费 | `user_roles` 记录全部角色，`profiles.role` 为主角色；`account_mode` 由是否有真实邮箱推导 | 组织优先、到期恢复及暂停期间续费的真实跨端回归（A01–A03） |
| Key 入班、试用 1 师 7 生 | 注册预检 + 激活时入班；`registration_keys` 按班级工作空间归属计席；标准/专业/组织套餐席位由 `plans`、合同及 RPC 统一校验 | 真实环境入班/移班/第 7、8 名边界验收（C02） |
| 标准 8 席、专业 16 席、组织按合同 | `plans` 种子：`standard` 8 席、`pro` 16 席、`org_standard`/`org_pro` 席位数空（按合同）；`server_grant_subscription` 校验容量、不降额 | 真实套餐账号与合同模板 |
| 专业管理与组织集中管理 | Teacher 教学与送审；Admin 进入组织工作台（需组织管理员 `is_manager`）；Console 管全平台；`requireFeature` 按套餐 `features` 做功能门（`course_review`/`audit_log`），Console 角色直接放行 | 专业套餐的客户侧交付：多教师、客户自主审核/审计入口尚未提供，官网标注“组织专业与标准目前相同”（A06） |
| 合同、开票 | 组织询价走邮件，工作台可提交开票申请，Console 人工审批；`payment_orders` 触发器写审计 | 自动开票不实现；合同模板、开票资料、开票人工流程待确认 |
| 取消与到期只读 | 取消在期末生效；到期/取消/暂停后 `resolveEntitlement` 与数据库工作空间写策略共同限制为只读 | 真实环境到期回归（C02） |

## 3. 术语

- **统一账户**（`account_mode = unified`）：用户名登录，内部 Auth 邮箱 `<username>@app.zentrix`，不对外显示邮箱；由 Key 注册或管理员创建。
- **开放账户**（`open`）：真实邮箱注册/登录（目前用于教师自助注册）；邮箱需验证。
- **角色**：`student` / `teacher` / `admin`（组织管理员）/ `console`（平台运维）。
- **工作空间**：`personal`（个人）或 `organization`（组织，UUID）；班级创建时固定归属。
- **订阅 / 授权**：`subscriptions` 一行绑定 `owner_type(account|organization)` + `owner_id` + `plan_code`；`get_my_entitlement()`/`resolveEntitlement` 计算当前生效授权。
- **席位**：账号维度 1 个账号 = 1 席；同一账号兼任多角色仍计 1 席；停用/移出组织释放。
- **注册 Key**：教师为班级生成的 `registration_keys` 码（大写 6–16 位），默认最多 50 次、可设过期/撤销。
- **试用**：`subscriptions.status='trial'`，`source='trial'`，由 `trial_grants` 保证每邮箱仅一次。

## 4. 角色与职责

| 角色 | 入口 | 职责 |
| --- | --- | --- |
| `student` | 学员端 `/workspace/<personal|org>/...` | 学习班级课程、章节检测、Notebook 运行与提交、查看反馈；仅本人数据与分配班级 |
| `teacher` | 教师端 `/workspace/<workspace>/...`（课程库/订阅为账号级 `/courses`、`/settings`） | 课程草稿/版本/送审、班级与开课安排、注册 Key、批改与审核、个人订阅下单 |
| `admin` | 组织管理端 `/workspace/<org-uuid>/...` | 查看所属组织席位/到期/成员，提交席位增购或开票申请；提交申请要求组织管理员 `is_manager`；不能调用 `/v1/admin/*` 平台接口 |
| `console` | 平台运维端 `/workspace/console/...` | 全平台账号/班级/课程审核/运行环境与节点/订阅与组织/审计；`admin_*` RPC 要求 `console` |

- 角色分离由 `20261225120000`、`20261225120100` 实现：历史平台管理员迁移为 `console`，组织管理员补 `admin`；`private.is_active_admin()` 只认 active 的 `console` 且要求存在有效 Auth 会话。
- 最后一名 active `console` 账号不能被停用或降权；`console` 账号之间只能互相重置密码。

## 5. 账号、注册与角色激活

### 5.1 规则

- 用户名：小写 `^[a-z0-9._-]{3,40}$`；显示名 1–80 字符；密码 8–256 字符；开放账户邮箱需合法且不得为 `@app.zentrix`。
- 注册 IP 限流：每小时 5 次（`server_consume_registration_attempt`）；重发确认邮件按 `resend:<ip>` 独立计数 5 次/小时。
- 注册返回 `active` 只表示账号可登录，**不代表角色已激活**；登录后无可进子站时进入主站 `/auth/roles`，只能激活已有待办（`student`、`teacher`）。
- 学员激活前展示入班与组织影响预览（`server_preview_student_activation`），确认字符串与当前用户绑定，数据库在准入锁下比对；信息变化返回 `P0409`（API 映射 409）。

### 5.2 Key 注册（统一账户，学员）

1. 教师端创建 Key（`teacher_create_registration_key`），Key 归属目标班级的工作空间。
2. 访客在 `/auth/register?mode=unified` 填用户名、姓名、密码与 Key；服务端创建 Auth 用户并调用 `server_complete_registration`。
3. 数据库在事务内校验 Key（存在、未撤销、未过期、有剩余次数）、占位容量、席位与组织归属，写 `profiles`、`user_roles`、`role_activations(student)` 并消耗 Key。
4. 学员登录后在 `/auth/roles` 确认入班并激活 `student`；组织班级会同时加入组织（已有成员不重复占席，满员时非成员拒绝），必要时暂停个人授权并保留剩余时长。

### 5.3 邮箱注册（开放账户，教师）

1. 主站 `/auth/register?mode=open` 提交邮箱、用户名等；Supabase 发送 8 位验证码邮件。
2. 未确认前记录在 `pending_registrations`；验证码通过 `/v1/auth/verify-email` 校验后调用 `server_complete_pending_registration` 开户。
3. 教师激活不重复发放已有个人授权；符合条件的新账号获得 7 天标准授权（最多 1 位老师 + 7 名学员）；此邮箱已领取试用时返回冲突。

### 5.4 管理员开户

- Console `POST /v1/admin/users` 支持统一/开放模式，指定角色（student/teacher/admin）与可选组织；`admin_create_profile` 写入资料、角色、组织成员。
- CSV 预览/导入（≤2 MiB）用于批量开号；初始密码需首次登录强制修改。
- 自助“忘记密码”尚未实现（当前只有登录后改密与 Console 重置密码）。

### 5.5 限制与待办（未实现）

- 注册 Key 仍以明文存储（`registration_keys.code`、`role_activations.key_code`、`pending_registrations.key_code`），哈希方案与旧 Key 兼容规则待定。
- `pending_registrations` 无定期清理/过期策略，只在完成注册时删除。
- 自助密码重置与邮件回归待办。

## 6. 套餐、价格与权益

`public.plans` 种子（`20261220120000`）：

| code | 名称 | 月价（分） | 年价（分） | 席位上限 | features |
| --- | --- | --- | --- | --- | --- |
| `standard` | 标准授权 | 4900 | 49000 | 8 | courses, classes, notebook_runs, grading, progress |
| `pro` | 专业授权 | 9900 | 99000 | 16 | 标准 + admin_console, course_review, audit_log |
| `org_standard` | 组织标准 | null（按合同） | null | null | 标准 + org_management |
| `org_pro` | 组织专业 | null（按合同） | null | null | 专业 + org_management |

- 官网 `/pricing` 展示：个人月付/年付（年付按 10 个月收，页面文案提示省两个月），组织按账号数报价；组织专业页面注明“目前教学功能和组织工作台与组织标准相同”。
- 功能门：API `assertFeature` 按生效订阅的 `features` 判定（`course_review`、`audit_log`），但 Console 的 `role=console` 直接放行；组织管理端只要求 `admin` 角色 + `is_manager`，未做 `pro` 套餐功能门。
- **未交付**：个人专业与组织专业承诺的多教师管理、客户自主审核/审计入口仍依赖 Console 或由管理员协助；A06 验收前不能视为专业套餐已交付。

## 7. 试用与配额

- 试用对象：首次激活 `teacher` 的开放账户（一个邮箱一次）；试用为标准授权，周期 7 天，`trial_grants` 记录唯一邮箱与到期时间。
- 席位：试用最多 1 位老师 + 7 名学员（第 8 名拒绝）；班级创建/学生入班/Key 消耗均校验。
- 运行配额：并发 1、每日 10 次、单次 15 秒。
  - 数据库 `private.check_trial_run_budget(student, grant)` 对同一试用授权统计 `execution_runs` + `lesson_check_runs`：在途（queued/running）≥1 拒绝；24 小时内记录总数 ≥10 拒绝。
  - 入队 RPC 对试用授权写入 `max_runtime_seconds = 15`（普通为 60）并记录 `trial_subscription_id`。
  - 执行器领取时使用该 `max_runtime_seconds` 限制沙箱墙钟时间（`run` 上限 60 秒）。
- 组织覆盖：组织授权生效时个人试用暂停（`pause_reason='org'`，记录 `paused_duration`/`org_pause_until`）；组织终止、离组或自然到期后按剩余时长恢复为 `trial`，仍适用试用配额。`server_update_subscription` 可对试用执行 `pause`/`resume` 并保留试用身份。

## 8. 班级、工作空间与席位归属

- 班级 `classes.workspace_type` 取值 `legacy`（早期未归属）、`personal`（个人）、`organization`（组织）；`personal_owner_id`/`organization_id` 与类型联动。归属列由触发器 `classes_workspace_fixed` 固定，创建后不可修改；旧 `legacy` 班级不自动猜测归属（由管理员确认/迁移）。
- 建班（`teacher_create_class` / `admin_create_class`）要求目标工作空间存在有效订阅（`private.teacher_require_class_write` / `create_workspace_class`）；个人班级只允许所有者作为教师，组织班级只允许组织成员作为教师或学生。
- 席位口径：
  - 账号工作空间：覆盖教师/管理员本人及其当前有效班级学员（`private.account_class_seat_users`），对账号订阅计席；换订阅时按现有班级关系重建席位成员（去重、排除已停用/不相关学员）。
  - 组织工作空间：`organization_members(removed_at is null)` 按账号各计 1 席；组织 `seat_limit` 取合同/增购审批结果。
- 组织 Key 激活：预览披露目标组织、自动入组、个人订阅暂停及剩余时长保留；激活时若已是组织成员不重复占席，满员时非成员不得新增或入班。
- 成员离开：`organization_members` 更新 `removed_at` 触发 `organization_members_revoke_class_assignments`：撤销该组织班级的成员关系与教师关系（保留历史提交/反馈/审计/Key）；再次加入不会自动恢复原班级分配。
- 停用账号：`admin_set_user_status('disabled')` 释放订阅成员、组织成员、班级成员关系并同步个人暂停；重新启用只恢复账号本身与其个人订阅成员关系，不自动重新加入外部班级/组织。
- Key 来源：通过 Key 自动加入组织时 `join_source='key'`，后续手工操作改为 `manual`；退出最后一个组织班级的自动入组成员释放组织席位，手动成员保留（具体由组织移除与 Key 逻辑处理）。

## 9. 订阅生命周期、暂停与账期

- 状态：`trial`、`active`、`paused`、`expired`、`cancelled`。每个 owner（account 或 organization）同一时刻最多一条 live 订阅（`subscriptions_live_owner_idx`），历史订阅保留。
- 组织优先：同一用户同时存在有效组织订阅与个人订阅时，以组织授权为生效授权；个人订阅转为 `paused`（`pause_reason='org'`），剩余时长精确记录在 `paused_duration`（及天数展示字段），不消耗。没有其他有效组织授权时恢复个人授权（含试用）。恢复由 `server_sync_account_pause` 计算，登录/权益查询/组织成员变更等路径触发，不仅依赖自然到期。
- 人工手动暂停（`pause_reason='manual'`）：`server_update_subscription('pause')` 冻结剩余时长；`resume` 从当前时间顺延剩余时长；`cancel` 在已付周期内标记 `cancel_at_period_end`，到期转 `cancelled`；`expire` 立即到期并清空暂停字段；`trial` 暂停后仍为 `trial`。
- 暂停期间续费（`server_grant_subscription`）：以 `now() + 已冻结剩余时长` 为基准叠加新周期；手动暂停保持 `paused` 并更新冻结时长；组织覆盖下的暂停个人续费不消耗时长。
- 账期：`monthly`/`yearly` 在 UTC 下按日历月/年推进，目标月无对应日则截断至月末（PostgreSQL interval 自然行为）；TypeScript `addBillingPeriod`/`computePeriodEnd` 与 SQL 行为一致（覆盖 1/31→2/28 或 29、4/30→5/30、闰日年付→次年 2/28）。提前续费从 `max(now, 原到期日)` 起算。
- 只读：到期/取消/暂停后 `get_my_entitlement`/`loadEntitlement` 返回 `read_only=true`；数据库 restrictive 策略（`student_can_write_offering`、`teacher_require_class_write` 等）与 API 工作空间写校验（`studentWriteAccess`、`teacher-scope` 的 `courseLibrary`/`requireClass`）共同限制写操作。手动无到期日的授权保持 active（长期有效，仅由 Console 管理）。
- 订阅来源 `source`：`manual`、`provider`、`legacy`、`trial`。

## 10. 订单与支付

- 个人在教师端/主站创建订单 `POST /v1/subscriptions/orders`（`planCode`、`billingCycle`），写 `payment_orders(pending)`，金额取 `plans` 对应周期价格（CNY）。
- 默认 `ZENTRIX_PAYMENT_PROVIDER=manual`：`manualProvider` 返回“联系管理员确认付款”的说明，不接受回调；Console 人工确认（`/v1/admin/orders/:id/confirm`）→ `server_transition_payment_order('paid')` → `server_grant_subscription`；取消同理，已支付订单不能取消，已取消订单不可再支付。
- Provider 接口 `PaymentProvider`（`createOrder` / `verifyWebhook` / `parseWebhook` / `queryOrder`）已抽象并支持注册；`POST /v1/payments/webhook/:provider` 验签后按 `external_order_id` 幂等转移。**当前只注册了 manual**；爱发电等待外部审核，尚未接入 Provider 与订单同步。
- 不自动续费、不绑定支付方式；含税展示价、不支持退款；`currency` 预留（当前仅 CNY）。

## 11. 组织工作台与申请

- 入口：组织管理端 `/workspace/<org-uuid>`，由 `GET /v1/organization/workbench` 提供当前组织信息、成员分页（`memberQuery`/`memberPage`，25 条/页）、订阅与到期、申请记录。
- 申请：`POST /v1/organization/workbench/requests`（`kind=seat_purchase|invoice`，增购必须带 `requestedSeatLimit`，开票必须带 `invoiceTitle`+`contactEmail`）；目标组织必须存在且调用者为有效 `is_manager` 成员，workspace 前缀必须与 `organizationId` 一致。
- 审批（Console）：`admin_resolve_organization_request`：仅 `pending` 可审批；增购通过前用 `check_organization_seat_purchase` 按最新已用席位与 `organizations.seat_limit` 复核，旧的较小/低于已用席位的申请被拒绝（不会降额）；重复审批拒绝；开票仅记录审批结果，人工开票。
- 组织订阅授予/变更由 Console 在 `/v1/admin/subscriptions` 完成；Console 组织管理还支持成员增删、管理员设置、组织席位上限调整（不允许低于当前已用席位）。

## 12. 决策记录

| # | 决策 | 结论 |
| --- | --- | --- |
| 1 | 多角色模型 | `user_roles` 关联表 + `profiles.role` 主角色兼容字段 |
| 2 | 试用防滥用 | 邮箱验证 + 注册 IP 限流；每邮箱一次试用 |
| 3 | 到期后权限 | 只读：可查看既有内容，不可新建/邀请/提交/运行 |
| 4 | Key 与授权过期 | Key 失效/超次/撤销拒绝且不建号；教师授权过期允许入班但只读（以数据库实现与测试为准） |
| 5 | 个人 + 组织授权并存 | 组织优先，个人订阅暂停（保留剩余时长），无其他有效组织授权时恢复 |
| 6 | 席位口径 | 账号各 1 席；停用或移出组织释放；同一账号多角色不重复计席 |
| 7 | 支付与开通 | Provider 适配器 + 人工默认，后续接 Provider |
| 8 | 价格与退款 | 人民币含税展示价，不支持退款，可随时取消续费（期末生效） |
| 9 | 试用执行资源 | 并发 1、每日 10 次、Notebook 单次 15 秒 |
| 10 | 注册限流 | 5 次/小时/IP（重发邮件独立计数） |
| 11 | 邮件通道 | Supabase SMTP/8 位验证码；真实环境仍需实发回归 |
| 12 | 建班与归属（A04） | `workspace_type` 创建时固定，触发器禁止修改；旧 `legacy` 不自动猜测 |
| 13 | 组织 Key（A04） | 激活前披露自动入组与个人授权暂停；已有成员不重复占席，满员不新增 |
| 14 | 多组织（B04） | 支持同账号多组织切换；workspace 路径决定上下文，不改变班级归属 |
| 15 | 账期（B02） | 月/年付按目标月末截断，提前续费从原到期日叠加 |
| 16 | 退组释放（A04） | 离开组织撤销组织班级分配，历史保留，重新加入不自动恢复 |
| 17 | 暂停期间续费（A02） | 按当前时间 + 冻结剩余时长累加；手动暂停保持暂停状态 |
| 18 | 平台/组织角色分离 | `console` 平台运维，`admin` 组织管理员（`is_manager` 可提交申请） |

## 13. 里程碑与实现记录

| 阶段 | 范围 | 验收目标 | 仓库状态 |
| --- | --- | --- | --- |
| M0 试点 | 人工开号、组织席位上限、到期日、审计 | 分配授权并阻止超额新增 | Console 账号、组织、订阅、审计已实现 |
| M1 试用 + Key | 多角色、邮箱验证、试用、Key 入班、配额 | 7 天带 7 名学员，第 8 名拒绝 | 已实现（`20261221` 起，多轮后续修正） |
| M2 自助转付费 | 个人月/年下单、人工确认、到期只读、Provider 可扩展 | 月付可停、年付不自动续 | 已实现 manual 流程与 Provider 接口 |
| M3 组织自助 | 组织工作台、增购/开票申请、组织优先暂停 | 查看席位/到期、人工审批、开票 | 已实现；开票人工 |

近期迁移要点：

- `20261224170000`：权益、席位与组织；`get_my_entitlement`、暂停/恢复、组织成员管理。
- `20261225120000` / `20261225120100`：新增 `console` 角色并分离组织管理员。
- `20261226000000`–`20261226040000`：分模式开户、头像、联系邮箱/资料 RPC、`pending_registrations` 用户名唯一。
- `20261226140840`：原子写入（`server_complete_pending_registration`、资料/角色/组织/订阅/订单事务 RPC、订单审计触发器）。
- `20261227163552`：订阅生命周期（暂停精确时长、组织优先、恢复试用、续费重建）。
- `20261227163827`：组织增购审批校验（不降额、不重复）。
- `20261227181754`：账期月末截断。
- `20261227184111`：班级工作空间归属与 Key 入班、组织成员来源、退组撤销班级分配。
- `20261227192840`：激活确认与预览绑定。
- `20261228205933`：工作空间级写授权（班级授权决定可写，过期只读，组织成员/教师归属校验）。
- `20261228211543`：组织/个人订阅与班级席位对账、席位重建、订阅容量保护。
- `20261228212511`：学习写入按班级授权（含试用配额字段），隐藏 pytest 条件门禁保持。

## 14. 待补充与已知缺口

- 自助密码重置与邮件回归未实现。
- 注册 Key 哈希存储、旧 Key 兼容与展示规则未定。
- `pending_registrations` 清理周期/保留时长/过期后重注册流程未定。
- 组织合同模板与开票资料确认，仍为人工流程。
- A06：专业套餐客户侧能力（多教师、自助审核/审计）未交付；官网承诺需与实现对齐。
- Console 部分列表（账号、订阅、订单、申请、组织）仍使用固定上限而非完整分页/检索（B05 部分未完成）。
- 真实部署环境验收（SMTP 实发、Key 入班、到期只读、人工订单、席位与开票审批）未完成，见 [`platform-alignment-checklist.md`](./platform-alignment-checklist.md) C02。
- 爱发电：等待外部审核；通过后再确认套餐/周期映射，接入 Provider 并回归订单同步。

## 15. 参考

- 官网：`apps/site/app/(site)/pricing/page.tsx`、`apps/site/components/pricing-plans.tsx`、`apps/site/app/(site)/features/page.tsx`、`apps/site/lib/entry-points.ts`。
- 接口文档：[system-api/README.md](./system-api/README.md) · [认证与会话](./system-api/auth-and-session.md) · [RPC 目录](./system-api/rpc-catalog.md)。
- 部署环境：[deployment-env.md](./deployment-env.md)。
