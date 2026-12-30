# 全平台对齐跟踪清单

检查基线：HEAD `ff7bacf`（2026-12-30）· 迁移至 `20261228212511` · [会员、注册与订阅 PRD](./membership-and-registration-prd.md)

**本次核对（2026-12-30）**：
- `pnpm typecheck`：13/13 任务通过。
- Web/API 单测：`apps/{admin,api,console,site,student,teacher}/tests/*.test.mjs` 共 **127 项通过**。
- 执行器单测：`services/executor/tests/*.test.mjs` **31 项通过**。
- 数据库 pgTAP（`supabase/tests/` 15 个 SQL 文件）与 build/lint **本次未执行**（本机无 `psql`/`supabase` 环境），状态依据迁移与测试源码。
- 真实部署环境（自托管 Supabase、SMTP、Vercel、执行节点）**未回归**。

**状态图例**：`[x]` 代码实现且仓库内有自动化回归；`[~]` 部分实现/缺回归；`[ ]` 未实现或仅剩部署验收。基线差异：原清单基于 `7ed0e1b`，此后 `f96f6fb` 新增 7 个迁移、15+ 个测试，本清单已按新代码重判。

> **跟踪方式**：P1 在开放商业订阅前处理，P2 在扩大使用规模前处理。每项先复现或确认产品规则，再修复并回归；验收后附 PR/测试记录。规则细节见 PRD。

## P1 · 订阅、席位与付费权益

- [x] **A01 组织到期恢复个人授权**：`server_sync_account_pause` / `server_effective_subscription`（`20261227163552`）处理自然到期、后台终止与离组；`subscription_lifecycle_test.sql` 覆盖多组织并存、终止/离组后恢复试用与剩余时长。部署回归归 C02。
- [x] **A02 暂停期间续费**：规则已确定（按当前时间 + 冻结剩余时长累加；手动暂停保持暂停），实现于 `server_grant_subscription`（`20261228211543`）；`billing_periods_test.sql`、`billing-periods.test.mjs`（early/paused renewal）与 `subscription-lifecycle.test.mjs` 覆盖。
- [~] **A03 试用恢复与配额**：恢复为 `trial`、保留剩余时长、并发 1/每日 10 次/单次 15 秒均已实现（`server_activate_role`、`check_trial_run_budget`、入队 `max_runtime_seconds=15`）；`subscription_lifecycle_test.sql` 覆盖恢复与配额身份，但并发/每日/15 秒的专门 SQL 回归与真实执行验证仍缺（归 C01/C02）。
- [x] **A04 入班与席位归属**：`classes.workspace_type` 归属固定（触发器 `classes_workspace_fixed`）；`class_workspace_enrollment_test.sql` 覆盖个人/组织/legacy 班级、7/8 席边界、组织 Key 入组不重复占席、退组撤销与停用释放；`teacher-workspaces`、`admin-class-workspaces`、`student-workspace-isolation` 等 API 单测覆盖工作空间与 Key 校验。跨端真实账号回归归 C02。
- [x] **A05 增购审批**：`admin_resolve_organization_request` 复核最新上限与已用席位，不降额、不重复生效；`organization_seat_requests_test.sql` 覆盖旧申请降额拒绝、重复审批拒绝、手工缩容不低于已用。
- [~] **A06 专业套餐交付**：角色分工已明确并实现（`console` 平台运维、`admin` 组织管理员、`is_manager` 可提交申请；`plans.features` 含 `course_review`/`audit_log`，API `requireFeature` 门控但 `console` 直接放行）。**未交付**：个人专业/组织专业的客户侧多教师管理、客户自主审核与审计入口仍依赖 Console，官网已注明组织专业与标准功能相同；需补齐入口或修订对外承诺后用专业套餐账号验收。

## P2 · 工程与跨端一致性

- [x] **B01 类型检查**：`pnpm typecheck` 13/13 通过（`packages/framework/nteract` 54 个错误已修复）。
- [x] **B02 账期**：TS `addBillingPeriod`/`computePeriodEnd` 与 SQL `server_grant_subscription`（UTC 日历区间）一致，月末截断；`billing-periods.test.mjs`（1/31→2/28/29、4/30→5/30 等）与 `billing_periods_test.sql`（含 Asia/Shanghai 时区、提前/暂停续费）覆盖。
- [x] **B03 席位展示**：工作空间目录、个人/组织席位统计与上限走 `get_my_entitlement`/`loadEntitlement` 精确计数；`organization-counts.test.mjs`、`entitlement-seats.test.mjs`、`workspace-entitlements` 覆盖截断上限外的总数与失败降级。真实 UI 展示未做跨端验收（C02）。
- [x] **B04 多组织**：路由 `/workspace/<uuid|personal>/portal/...` 与 API `/workspace/<ws>/v1/...` 已实现（含旧书签重定向）；`workspace-directory.test.mjs`、`student-workspace-isolation.test.mjs`、`teacher-workspaces.test.mjs`、`admin-class-workspaces.test.mjs` 覆盖切换、越权、班级归属固定与写入隔离。真实账号跨组织切换与授权仍待部署验收（C02）。
- [~] **B05 列表分页**：组织工作台成员已支持 `memberQuery`/`memberPage`（25 条/页）并可在超出旧查询上限时定位最后一名成员（`organization-counts.test.mjs` 覆盖）。**未完成**：Console 的组织、成员、账号、订阅、订单、申请列表仍使用固定 `.limit(...)`（如账号 250、订阅 300、订单/申请 100、组织预览 200），超过上限的历史记录无法翻页找到。

## 回归与文档

- [~] **C01 自动化回归**：新增 `apps/api/tests/*.test.mjs` 13 个文件（127 项单测通过）与 `supabase/tests/` 15 个 SQL 文件（本次未执行）；执行器 31 项通过。未复跑 `pnpm build`、`pnpm lint` 与 pgTAP；A03 配额、A06、B05 仍缺回归。
- [ ] **C02 部署验收**：在真实/测试环境验证 SMTP 实发与重发、邮箱确认 8 位验证码、角色激活、Key 入班、组织 Key 与席位、Notebook 一次运行与配额、到期只读、人工订单确认、席位增购与开票审批、跨组织切换、执行节点认证与安全过期。本次无部署环境，全部待做。
- [x] **C03 文档同步**：`docs/dev/` 已按 HEAD 重写（system-api 接口面/数据库/RPC/Server Action/执行器/存储/流程、PRD、本清单、部署环境）；根 `README.md`/`README.en.md` 改为面向用户的产品说明，开发向内容集中到 `docs/dev/README.md`；早期 `PLAN.md` 已删除。

## 已知待办与外部依赖

- [ ] 自助密码重置与邮件回归：当前只有登录后改密与 Console 重置密码，无忘记密码流程。
- [ ] 注册 Key 哈希存储方案、旧 Key 兼容与展示规则：`registration_keys.code` 等仍为明文。
- [ ] `pending_registrations` 清理周期、保留时长及过期后重新注册流程：仅在完成注册时删除，无周期清理。
- [ ] 组织合同模板与开票资料确认：当前保留人工流程。
- [ ] **爱发电（等待外部审核，不计缺陷、不阻塞上述任务）**：Provider 仅注册了 `manual`；审核通过后再确认套餐与周期映射、接入 Provider 并回归订单状态同步。

## 文档外待对齐

- `services/executor/README.md`：前半部分与结尾对普通 Notebook 运行是否已接入执行器、隐藏 pytest 状态的描述互相矛盾，需按当前代码/迁移与真实节点策略统一。
- 容量与安全门槛未通过前，**生产试用仍未开放**这一结论不变；对外表述以根 `README.md` 与 `docs/dev/README.md` 的“当前阶段/验收”为准。
