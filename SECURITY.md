# 安全策略

## 报告漏洞

**不要通过公开 issue、PR、讨论区或社交媒体披露漏洞。**

首选 **GitHub 私密漏洞报告**（仓库 Security 标签页 → Report a vulnerability）：

<https://github.com/NEXORA-Studios/Zentrix/security/advisories/new>

无法使用 GitHub 时改走邮件：

- 邮箱：1913532130@qq.com
- 备用邮箱：jim.lin@nexora-studios.tech
- 主题前缀写 `[SECURITY]`，方便过滤

请在首封邮件里给出：

1. 受影响的组件与版本（`git rev-parse --short HEAD` 或部署环境）
2. 复现步骤或最小 PoC；涉及执行器时说明是否在沙箱内
3. 影响判断：能否读取他人数据、能否越权写入、能否逃出沙箱、是否需要学员交互
4. 是否已经公开，以及你希望的时间线

**不要**在报告里附带真实学员数据、生产数据库导出或他人的密钥。需要证据时用自建测试账号。

### 响应预期

这是一个单人维护的项目，没有 7×24 值班，也没有赏金：

- 3 个工作日内确认收到
- 确认后给出初步定级与修复计划
- 默认按 90 天协调披露；修复已发布或双方同意可提前公开

如果 3 个工作日内没有回复，请再发一封，邮件可能进了垃圾箱。

## 支持范围

只有 `main` 分支的最新提交在支持范围内，没有 LTS 分支和历史版本回补。

| 在范围内 | 不在范围内 |
| --- | --- |
| 三个应用（`apps/*`）的鉴权、越权与注入问题 | 上游 Supabase、Postgres、Docker、Vercel 自身的漏洞（请报给对应项目） |
| 数据库迁移、RLS 策略、`security definer` 函数 | 第三方依赖的已知 CVE，除非本项目对其使用方式加重了影响 |
| 执行器的隔离、逃逸、配额绕过、租约与结果伪造 | 其他人在自己的服务器上部署的实例 |
| 密钥泄漏、默认凭据、部署配置错误 | 需要物理接触服务器或已取得 root 的攻击 |
| 隐藏测试泄漏、提交伪造、成绩篡改 | 单纯的资源耗尽（见下「已知限制」） |

## 威胁模型

- **浏览器不可信**。所有权限判断都在服务端：Server Action + RLS，不依赖前端隐藏控件。
- **service role key 是最高权限**，只允许出现在服务端（Vercel 环境变量、执行节点 `.env`），
  绝不能进 `NEXT_PUBLIC_*` 或客户端包。
- **学员代码视为恶意**。执行器默认它能读文件、开进程、耗资源，因此每次运行都是新的
  rootless 容器：无网络、只读根、`--cap-drop=ALL`、seccomp、非 root uid、tmpfs、资源配额。
- **结果通道单向**。学员代码的输出经 runner 过滤后才回到 worker，隐藏测试的输入、期望输出和
  pytest 源码不会出现在回传结果里。

## 已知限制（请不要重复报告）

这些是已记录、已知且未修复的问题，不是新漏洞：

- 宿主机的 cgroup v2 CPU 控制器不生效，`--cpus` 实际不限流，靠并发上限（4）与执行时限兜底
- 隐藏 pytest 用例**已暂停**：同一容器内无法对学员代码保密，提交时直接拒绝
- 恶意代码逃逸测试套件尚未完成，沙箱的边界强度仍在验证中
- 单执行节点，无故障转移；节点故障时新任务排队
- 备份为手动执行，未做异地副本与正式 RPO/RTO

若你的报告能证明上述任一项可被实际利用并造成越权或数据泄漏，那属于新问题，请照常报告。

## 自托管加固清单

自己部署时至少要确认：

1. 轮换所有默认密钥，`.env` 不进版本库；`SUPABASE_SERVICE_ROLE_KEY` 只放服务端
2. 只对外暴露 443；Postgres（5432）与 API 网关（8000）绑定 `127.0.0.1`
3. Auth 的 `SITE_URL` 与 `ADDITIONAL_REDIRECT_URLS` 收敛到自己的域名，关闭公开注册
4. 定期跑 `supabase db advisors` 与 `supabase test db`，确认 RLS 未被改坏
5. 执行节点：rootless Docker、seccomp、非 root 用户、跑过 `node src/attest.mjs` 再启动 worker
6. 审计日志与告警不写入密码、密钥、完整代码输出或隐藏测试内容
7. 备份可用且演练过恢复；当前方案只适用于小范围试用

## 致谢

修复发布后会在 release notes 中致谢报告者（默认署名，可选择匿名）。

---

## English summary

Report vulnerabilities through **GitHub private vulnerability reporting**
(<https://github.com/NEXORA-Studios/Zentrix/security/advisories/new>), or by email to
**1913532130@qq.com** (alternate: jim.lin@nexora-studios.tech) with the subject prefix
`[SECURITY]` when GitHub is not available. Do not open public issues.

Include the affected commit, reproduction steps and impact, and never attach real learner data or
production secrets.

This is a single-maintainer project with no bug bounty and no 24/7 on-call: expect an
acknowledgement within three working days and coordinated disclosure within 90 days by default.
Only the latest `main` commit is supported.

In scope: the three apps' authorization and injection issues, RLS policies and `security definer`
functions, the executor's isolation and lease/result handling, and leaked credentials or insecure
defaults. Out of scope: upstream Supabase/Postgres/Docker/Vercel vulnerabilities, third-party CVEs,
other people's deployments, and physical access.

Known and already documented: the host cannot enforce cgroup CPU quotas, hidden pytest cases are
paused, the hostile-code escape suite is not finished, there is a single execution node, and
backups are manual. See 「已知限制」 above for the full list.
