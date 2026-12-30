# 执行器服务（services/executor）

> 基线 HEAD `ff7bacf`（2026-12-30）。实现：`services/executor/src/{preflight,sandbox-command,test-worker,attest}.mjs`、`runner/*`、`security/seccomp.json`。节点实际部署与验收状态见 `services/executor/README.md` 与根 `README.md` 状态表；本文以代码为准，部署说明与代码有出入处会明确标注。

## 角色

- 独立 Node.js 进程，运行在专用执行节点上；唯一外部 `service_role` 消费者，只通过 `executor_*` RPC 领取/回报任务、发心跳、读租约，不直接访问业务表。
- 三类队列（同一数据库）：自动测试 `test_runs`、章节编程检测 `lesson_check_runs`、学员一次性 Notebook 运行 `execution_runs`。
- 队列准入在数据库侧（`executor_claim_next_*`），执行器侧按 `ZENTRIX_WORKER_CONCURRENCY`（默认 4，夹在 1–8）并发领取，**优先测试 → 章节检测 → Notebook 运行**（`test-worker.mjs` 循环顺序）。

## 配置（环境变量）

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `SUPABASE_URL` | 是 | 必须为 `https:`，否则启动报错 |
| `SUPABASE_SERVICE_ROLE_KEY` | 是 | service_role key |
| `ZENTRIX_EXECUTION_NODE_KEY` | 是 | 节点标识，`^[a-z0-9._-]{2,100}$` |
| `ZENTRIX_WORKER_CONCURRENCY` | 否 | 默认 4，最终 `min(8, max(1, trunc(value)))` |
| `ZENTRIX_PROBE_IMAGE` | 否 | `attest.mjs` 探测镜像（示例 `alpine:3.20`） |
| `DOCKER_HOST` | 否 | rootless Docker socket，例如 `unix:///run/user/<uid>/docker.sock` |

命令：`pnpm --filter @zentrix/service-executor check`（语法检查）、`test`（`node --test tests/*.test.mjs`）、`worker`、`attest`；`node src/preflight.mjs` 单独体检；`node src/attest.mjs [--dry-run]` 测量并上报节点认证。

## 启动 preflight（`src/preflight.mjs`）

worker 与每次 `runSandbox` 都会执行 preflight；不通过即拒绝启动/拒绝执行（fail-closed）。检查项（`tests/security.test.mjs` 也断言）：

- CPU：`docker info.NCPU >= 4`
- 内存：`MemTotal >= 7680 MiB`（8 GiB 目标 ±512 MiB 容差）
- 磁盘：Docker root 所在文件系统总容量 `>= 24 GiB` 且可用 `>= 16 GiB`
- Docker 守护进程为 **rootless**；启用 **seccomp**，且 `/etc/zentrix/seccomp.json` 的 SHA-256 与仓库内 `services/executor/security/seccomp.json` 一致
- 校验 seccomp profile 默认动作/架构（x86_64）与禁用系统调用等结构；AppArmor **不**作为要求（rootless Docker 会静默忽略自定义 AppArmor profile）
- 返回节点容量指标用于心跳；`preflight.mjs` 直接运行时未通过设置非零退出码

## 沙箱（`src/sandbox-command.mjs`）

`runSandbox({ imageDigest, kind, input, timeoutMs, signal })` 用 Docker 运行一次性容器，镜像必须为 `sha256:<64 hex>` 摘要，`kind` 为 `run`（一次性运行）或 `test`（自动测试/章节检测）。

固定参数：

```text
docker run --init -i
  --network=none --read-only --cap-drop=ALL
  --security-opt=seccomp=/etc/zentrix/seccomp.json
  --security-opt=no-new-privileges:true
  --user=65532:65532
  --memory=<run:256m | test:512m> --memory-swap=<同值>
  --cpus=<run:0.25 | test:0.5>
  --ulimit=cpu=<run:60 | test:300>:<同值> --ulimit=nofile=128:128
  --ulimit=fsize=209715200:209715200 --pids-limit=64
  --workdir=/workspace
  --tmpfs=/workspace:rw,noexec,nosuid,nodev,size=256m,uid=65532,gid=65532,mode=0700
  --tmpfs=/tmp:rw,noexec,nosuid,nodev,size=32m,uid=65532,gid=65532,mode=0700
  --env=PYTHONDONTWRITEBYTECODE=1 --env=PYTHONNOUSERSITE=1
  --entrypoint=/usr/local/bin/zentrix-runner <imageDigest> <run|test>
```

- 挂载：无宿主目录挂载；仅有受限 tmpfs。`--cidfile`、容器 label `zentrix.execution_id=<uuid>` 用于清理/取消。
- 输出：JSON 经 stdin 传入；容器输出超过 **1 MiB** 或被判定 OOM/超时/中止时终止；清理失败标记 `containerCleanupFailed`。
- 结果分类（`classifySandboxResult`）：清理失败/runner 进程失败 → `system_failure`；超时 → `timeout`；输出超限或 OOM → `resource_limit`；正常退出解析 runner JSON（仅允许 `status`、`score`、`public_result`）。
- 已知限制（README 记录，非本文推断）：测试内核忽略 cgroup v2 CPU quota，`--cpus` 实际不生效，`execution_nodes.cpu_quota_enforced` 记为 false；seccomp 策略尚未经过恶意代码逃逸测试。

## Runner 契约（`runner/`）

- 镜像由 `runner/Dockerfile` 构建（`runner/build.sh` 输出摘要，供 `managed_environments.image_digest` 固定）；`runner/smoke-test.sh` 在真实沙箱参数下跑 fixtures。
- stdin：一个 JSON 任务；stdout：一个 JSON 结果 `{ "status": "passed"|"failed", "score": 0..100, "public_result": { "public_tests": [{ "name", "passed" }] } }`（`run` 类型的输出为受限 `outputs`）。
- 只允许公开用例名与通过标记离开容器；隐藏输入/期望输出/pytest 源码不序列化。
- **隐藏 pytest 隔离**：`runner/zentrix_hidden_pytest.py` 由可信父进程收集测试后 unlink 源文件，再在子进程中运行学员代码，二者仅通过受限 JSON 管道交换安全值。含隐藏 pytest 的任务需要节点 `hidden_test_isolation_verified = true`（由 `executor_attest_hidden_pytest` 记录）；纯隐藏 `io` 用例因每用例独立进程可被服务。当前迁移不再一律拒绝含隐藏 pytest 的提交，改为该条件门禁（见 `20261211160000`、`20261211170000`、`20261228212511`）。

## 队列与租约语义

### 领取/回报 RPC

| 队列 | 领取 | 回报 | 租约检查 | 关键约束 |
| --- | --- | --- | --- | --- |
| 自动测试 | `executor_claim_next_test(node_key)` | `executor_finish_test(...)` → `submission_status` | `executor_test_lease_active` | 共享上限 `execution.concurrent_job_limit`（默认 8）；测试子上限 3；对隐藏 pytest 校验节点隔离认证；平台失败重试同快照 |
| 章节编程检测 | `executor_claim_next_check(node_key)` | `executor_finish_check(...)` | `executor_check_lease_active` | 25 分钟租约，计入测试配额；每学员最多 5 个编程答案、2 个在途运行 |
| 一次性 Notebook 运行 | `executor_claim_next_run(node_key)` | `executor_finish_run(...)` | `executor_run_lease_active` | 共享上限；每学员最多 2 个在途；`max_runtime_seconds` 1–60 |

- **心跳**：`executor_heartbeat_node(node_key, display_name, cpu_capacity, memory_capacity_mib, disk_capacity_mib)` 启动时调用，之后每 30 秒一次；瞬时网络错误 5 秒退避重试；心跳失败会中止正在运行的沙箱（不产生成绩）。心跳不改变安全认证字段。
- **租约**：执行期间以 1 秒间隔调用 `executor_*_lease_active`；租约被撤销/超时则 abort 沙箱并终止容器，不上报成绩。
- **启动鲁棒性**：网络/DNS/Supabase 瞬时错误在 worker 启动与领取失败时打印并 5 秒退避，不退出进程（避免 systemd 重启风暴）。
- **结果绑定**：领取返回 `environment_image_digest`（测试还返回 `environment_category`），worker 用该摘要启动容器，不使用本地默认镜像。
- **结果过滤**：测试 `public_result` 仅允许 `public_tests`（≤100 条，name ≤80 字符，总大小 ≤64 KiB）；运行输出最多 100 个 cell、总字符 ≤30000；超限归一化为 `system_failure`/`resource_limit`。

### 节点认证（`attest.mjs`）

- `node src/attest.mjs` 在真实容器中按沙箱参数测量隔离属性，写回 `execution_nodes`（`executor_attest_node`）：rootless、seccomp 摘要、无网络、只读根、无宿主挂载、资源限制等；`--dry-run` 只测量不上报。
- 每 6 小时由 `zentrix-attest.timer` 刷新（README），因为可用性闸门拒绝超过 24 小时的认证（`last_security_check_at`）。
- 隐藏 pytest 隔离认证单独经 `executor_attest_hidden_pytest(node_key, runner_digest, evidence)`；服务端校验探针证据后设置 `hidden_test_isolation_verified`。
- 是否可用（提交/运行/领取）由 API `src/execution-gate.ts` 与数据库 RPC 共同判定：要求 active 环境 + 通过安全认证且未过期的健康节点；任何一项失败时返回 `unavailable`（fail-closed）。

## 源码内测试覆盖

`services/executor/tests/security.test.mjs`（29 项）与 `worker-retry.test.mjs`（1 项）覆盖 preflight 拒绝、沙箱固定参数、清理、租约撤销杀容器、心跳续期与失败中止、多任务并发、结果过滤、隐藏测试隔离探针、一次性运行与章节检测 worker 路径；`supabase/tests/execution_queue_test.sql`、`run_queue_test.sql`、`pytest_gate_test.sql` 覆盖数据库侧准入与门禁。

## 状态与未完成项（须与部署事实区分）

- 根 `README.md` 状态表：自动测试与一次性运行队列已实现、staging 实测通过；**隐藏 pytest 标为“暂停/提交时拒绝”**；恶意代码逃逸、30 人在线验收**未完成**；生产试用**未开放**。
- `services/executor/README.md` 记录 `hk-zentrix-01` 已对某固定 runner 摘要完成认证，并记录 8 名学员 16 次运行（并发 4、8.8 秒排空）的 staging 观察；同一文件又写明应用层尚未把普通 Notebook 运行提交到该边界，与本仓库当前代码（`server_request_notebook_run` 已接入）存在表述矛盾——以实际部署与代码为准，不能仅凭 README 视为验收通过。
- 代码迁移中的隐藏 pytest 门禁是“存在已认证节点即可运行”，与根 README 的“直接拒绝”描述不一致；需在部署与文档中确认哪一项是当前线上策略。
