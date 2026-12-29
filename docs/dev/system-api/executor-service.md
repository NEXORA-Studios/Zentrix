# 执行器服务（`services/executor`）

执行器是唯一持有 `service_role` key 的外部进程。它跑在独立节点上，用 rootless Docker + seccomp 沙箱执行学员代码，通过 `executor_*` RPC 与 Postgres 交互。

## 角色与配置

| 项              | 值                                                                                                                    |
| --------------- | --------------------------------------------------------------------------------------------------------------------- |
| 入口            | `services/executor/src/test-worker.mjs` `runWorker()`                                                                 |
| Supabase 客户端 | `@supabase/supabase-js` `createClient(url, serviceRoleKey, {persistSession:false})`                                   |
| 必需环境变量    | `SUPABASE_URL`（**必须 https**）、`SUPABASE_SERVICE_ROLE_KEY`、`ZENTRIX_EXECUTION_NODE_KEY`（`^[a-z0-9._-]{2,100}$`） |
| 可选            | `ZENTRIX_WORKER_CONCURRENCY`（默认 4，1–8）、`ZENTRIX_PROBE_IMAGE`（attest 用，默认 alpine:3.20）                     |
| 启动门槛        | `runPreflight()` 必须全部通过（rootless daemon、seccomp、内存/磁盘容量等）否则拒绝启动                                |

> `https` 要求是硬约束：`parsedUrl.protocol !== 'https:'` 直接抛错。publishable key 不能替代 service key。

## 节点认证（`attest.mjs`）

`node src/attest.mjs` 在真实容器里测量隔离能力，调 `executor_attest_node` 写入结果：

- 必传 `p_checks` object，含 6 个 boolean：`rootless_runtime` / `network_isolation` / `read_only_root` / `no_host_mounts` / `resource_limits` / `seccomp_enforced`。
- `security_attested = 所有 6 项为 true 且 seccomp_profile_digest 为 sha256:...`。
- `--dry-run` 只测量不写库。
- AppArmor **不**作为基线：rootless Docker 静默忽略 `--security-opt apparmor=...`，要求它会阻塞所有作业（见 moby/moby#41931）。

`isExecutionAvailable`（`apps/api/src/execution-gate.ts`）在每次运行/提交前用 service 客户端读 `execution_nodes`，要求至少一个节点：`status=healthy` + 心跳 ≤90s + 安全认证 ≤24h + 容量达标（cpu≥4, mem≥7680, disk≥24576）+ 全部安全布尔为 true + seccomp 摘要合法。

## 沙箱契约（`sandbox-command.mjs`）

每个作业是**一次性容器**，返回后销毁。两种 kind：

| kind   | 内存 | CPU  | 时限 | 用途                     |
| ------ | ---- | ---- | ---- | ------------------------ |
| `run`  | 256m | 0.25 | 60s  | 学员点"运行"的一次性执行 |
| `test` | 512m | 0.5  | 300s | 提交后的自动评分测试     |

Docker 参数（fail-closed）：`--network=none`、`--read-only`、`--cap-drop=ALL`、`--security-opt seccomp=/etc/zentrix/seccomp.json`、`--security-opt no-new-privileges:true`、`--user=65532:65532`、`--pids-limit=64`、`--tmpfs /workspace`（noexec）+ `/tmp`、`--entrypoint=/usr/local/bin/zentrix-runner`、镜像用 `sha256:` 摘要 pin。

> CPU 配额在当前内核无效（cgroup v2 CPU 控制被忽略，`--cpus` 无作用），故 `execution_nodes.cpu_quota_enforced=false`；内存/pids 限制有效。256m 是实测下限（128m 读 20MB CSV 被 OOM）。

## Runner 契约

`runner/` 构建的镜像，入口 `zentrix-runner` 接一个 JSON job on stdin，产一个 JSON result on stdout：

- **test**：`{status:"passed"|"failed", score:0..100, public_result:{public_tests:[{name,passed}]}}`。只有公开用例名 + 通过/失败离开容器；隐藏输入/期望/pytest 源**绝不**序列化。
- **run**：`{outputs:[{index, stdout, stderr, failed}]}`。

worker 端 `normalizePublicResult` / `normalizeRunResult` 严格校验 schema，越界字段 → `system_failure`（`invalid_runner_result`）。

## 队列循环（`test-worker.mjs`）

```text
runWorker()
  ├─ preflight() → 失败抛错退出
  ├─ sendHeartbeat()  ← 启动时一次
  ├─ while !aborted:
  │    if (now - lastHeartbeat >= 30s) sendHeartbeat()
  │    if (inFlight >= slots) await Promise.race(inFlight); continue
  │    job = executor_claim_next_test(nodeKey)   ← tests 优先
  │    if job: dispatch(runOne); continue
  │    run = executor_claim_next_run(nodeKey)
  │    if run: dispatch(runOneShot); continue
  │    pause(1s)
  └─ finally: Promise.allSettled(inFlight)
```

- **tests 优先于 runs**：避免评分被练习运行饿死。
- **并发**：`ZENTRIX_WORKER_CONCURRENCY`（默认 4）个作业同时在飞，独立 claim。
- **`55000` 暂停**：claim 返回 `55000`（达到 `job_limit` 或无可用作业）→ `pause(5s)` 再试。

## 作业生命周期

### test 作业（`runOne`）

1. `executor_claim_next_test` → 拿到 `test_run_id` + `document_snapshot` + `test_config` + environment 元数据。
2. `runSandbox({kind:"test", imageDigest, input:{document, test_config}})`。
3. `classifySandboxResult`：cleanup 失败 → `system_failure`；aborted → `worker_shutdown`；超时 → `timeout`(score 0)；output/oom → `resource_limit`(score 0)；非零退出 → `runner_process_failed`。
4. 解析 stdout → `normalizePublicResult`（只留 `public_tests`）。
5. `executor_finish_test(nodeKey, test_run_id, status, score, public_result)`。
    - `55000` → 视作已撤销，静默返回（不重试）。
    - 成功 → `submission_status` 更新（passed → completed）。

### run 作业（`runOneShot`）

1. `executor_claim_next_run` → `run_id` + `document` + `cell_index`。
2. `runSandbox({kind:"run", ...})`。
3. 失败分类同上（`run_time_limit` 而非 `test_time_limit`）。
4. 解析 stdout → `normalizeRunResult`（`outputs[]`，≤100 项）。
5. `executor_finish_run(nodeKey, run_id, status, result)`。

## 租约与撤销

- claim 时设 `lease_expires_at`（test 5 分钟，run 60s）。
- worker 在长作业中轮询 `executor_test_lease_active` / `executor_run_lease_active`：
    - 管理员 `admin_set_offering_status(disabled)` 会把 running test_runs 置 `system_failure` + 清租约。
    - worker 检测到租约失效 → **杀容器**，以 `worker_lease_expired` 或 `system_failure` 结束。
- `executor_claim_next_*` 开头会回收所有过期租约（`lease_expires_at < now` 的 running → `system_failure` + `worker_lease_expired`）。

## 并发上限

- `private.job_limit()` = `runtime_settings.execution.concurrent_job_limit`，clamp 1–8（默认 8）。
- `private.running_job_count()` = running test_runs + running execution_runs + running lesson_check_runs。
- `executor_claim_next_test` / `executor_claim_next_run` 在 `running_job_count >= job_limit` 时返回空（不抛错）。
- 自动测试另有上限 3（含在总数内）。
- **学员运行**：普通账号 Notebook、章节编程检测各最多 2 个 queued/running；试用账号两类合计并发 1、滚动 24 小时 10 次。`execution_runs.max_runtime_seconds` 将试用 Notebook 单次上限从 60 秒降到 15 秒，不是检测或提交测试的统一超时。节点 worker 默认 4 不代表账号配额。
- **提交**：同一学生同一任务最多 1 个 queued/running `submission_snapshots`（部分唯一索引）。未批改的上一版提交在再次提交时被原地覆盖（同 id），已批改的提交保留为历史并新建快照。

## 隐藏 pytest：历史暂停与后续认证

`20261211150000` 至 `20261211170000` 引入 `executor_attest_hidden_pytest` 和认证后的条件提交、领取。是否实际可用还需核验节点。以下是旧迁移 `20261129163559_pause_pytest_mode.sql` 的行为，不代表当前所有节点：

- `private.task_requires_hidden_isolation(test_config)` = mode=pytest 且有 hidden 用例。
- `server_submit_notebook_snapshot` 对此类任务 `raise 'pytest tasks are paused' using errcode='55000'`——**提交时直接拒绝**。
- `executor_claim_next_test` 跳过此类 test_run（不 lease）。
- 原因：隐藏 pytest 源在同一容器内可被学员代码读取，`hidden_test_isolation_verified` 无法为 true。
- io 模式仍可用：每个 case 独立进程，runner 只喂 stdin。

## 负载测试脚本

`services/executor/scripts/load-runs.mjs`（`ZENTRIX_LOAD_TEST=1` 才跑）：用 service_role 直调 `server_request_notebook_run` 模拟 8 学员各 2 run，验证并发上限与队列排空。staging 实测：8 学员 16 runs，最多 4 并发容器，8.8s 排空，enqueue p50 68ms。

## 历史生产门槛（需按目标环境复核）

见 `services/executor/README.md`：

- 隐藏 pytest 隔离设计未完成。
- 恶意代码逃逸测试未跑。
- 30 人在线 + 8 并发作业（含 3 自动测试）的验收未完成。
- 未 provision 免费 4vCPU/8GiB/24GiB 节点。
- 内核级网络拒绝测试未跑。

未通过前不对外招生（见 `README.md` 状态表）。
