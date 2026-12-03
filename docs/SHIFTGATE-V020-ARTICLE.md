# 同一个 Git 提交，为什么两个编码 Agent 看到的上下文不一样？

同一个仓库，同一个 Git 提交，`git status` 也是干净的。可上午用一个编码 Agent 改代码、下午换成另一个，或者两位成员用不同工具打开同一分支时，两轮会话仍可能按不同的前提开工。

原因往往在 Git 边界之外。不同工具在指令文件查找边界、用户级配置和全局记忆上的实现并不统一，下面四行目录树就是一种典型分歧：

```text
workspace/
├── AGENTS.md        # 仓库外父目录指令：部分 Agent 会继续向上读取
└── service-a/       # Git 根目录（.git/ 在此）
    └── AGENTS.md    # 仓库内指令：按 Git 根目录截断项目查找的 Agent 止步于此
```

在这个目录示例中，[Codex](https://learn.chatgpt.com/docs/agent-configuration/agents-md) 的项目级向上查找以 Git 根目录为边界（此外仍会按配置读取用户级指令与启动路径内的文件）。而根据官方文档，[Claude Code](https://code.claude.com/docs/en/memory) 会加载工作目录及上级目录中的 `CLAUDE.md`（满足版本和配置条件时也包含 `AGENTS.md`），[OpenCode](https://opencode.ai/docs/instructions/) 在主目录内的工作区会向主目录方向逐级查找 `AGENTS.md`，[Gemini CLI](https://geminicli.com/docs/cli/gemini-md/) 也会扫描工作区及父目录中的 `GEMINI.md` 或自定义文件名。上图中的 `AGENTS.md` 用来说明目录边界。各工具实际读取的文件名及优先级不同，是否读取这份文件取决于工具版本和配置；但只要团队混用工具，同一提交下就可能出现隐性上下文分叉。

这也是 [Shiftgate](https://github.com/cheah505-cyber/shiftgate) v0.2.0 的出发点：多 Agent 协作同时需要**跨会话续接**与**跨项目隔离**，而自动记忆如果跨项目复用，可能把旧上下文带入新任务，具体影响取决于实现和配置。Shiftgate 不是记忆库，也不接管 Agent，只做两件具体的事：先排查指令与配置来源，再在需要时把可从磁盘恢复的任务状态留给下一轮会话。

## 一个实测案例：仓库上方的 `AGENTS.md`

Shiftgate v0.2.0 公开 README 记录了一次实际运行输出（路径已脱敏）：

```text
shiftgate doctor v0.2.0
Target: /path/to/repo (repo root: /path/to/repo)

[PASS] SG-DOC-01  L0 global instructions
[PASS] SG-DOC-02  Global skills hygiene
[WARN] SG-DOC-03  Parent-directory bubbling & entry conflicts (1 finding)
       - [WARN] parent-instruction-bubbling: /path/to/AGENTS.md
         Hint: Move parent workspace control files to a sibling directory so child repos have no ancestor AGENTS.md/CLAUDE.md.
[PASS] SG-DOC-04  Black-box global memory & Layer-2 gitignore
[PASS] SG-DOC-05  Code-layer runtime boundaries
[PASS] SG-DOC-06  Handoff & summary context budgets

Summary: 0 FAIL, 1 WARN, 5 PASS, 0 SKIP (exit 0)
```

`doctor` 直接指出了仓库上方的 `/path/to/AGENTS.md`。移走该文件后复跑，警告消失，结果变为 `0 FAIL, 0 WARN, 6 PASS`。

这个案例能证明的是：`doctor` 可以定位仓库外容易被忽视的父目录指令，并在调整布局后复验确认。但它只是一次具体实测，不能据此推断父目录冒泡在开发者群体中有多普遍。

如果团队本身有意在父目录维护共享指令，看到 `SG-DOC-03` 也不必直接删除，更适合核对两点：这份规则是否确实打算覆盖下面所有子仓库，以及团队使用的每个编码 Agent 是否都会读取 Git 根目录之外的文件。如果只有部分工具会读取，所谓“共享规则”实际上就成了工具间的隐性分叉。

## `doctor` 检查哪些迹象，边界在哪

`doctor` 通过六组规则检查多 Agent 仓库中几类特定迹象，而非声称能识别所有污染：

- **上下文串味与入口分叉迹象**：检查用户级全局指令污染线索（`SG-DOC-01`）、全局技能重复/失效软链接/仓库级技能泄漏（`SG-DOC-02`）、父目录指令冒泡及仓库内双入口冲突如实质性 `AGENTS.md` 与 `CLAUDE.md` 并存（`SG-DOC-03`），以及全局记忆写入特征（`SG-DOC-04`）。
- **代码层与工作区污染迹象**：检查全局 Git 忽略基线是否缺失或不完整（`SG-DOC-04`），以及运行时混用迹象——如混杂锁文件或越界引入 `Bun.*`、`Deno.*` API（`SG-DOC-05`）。
- **文件体积超标**：检查入口、交接和摘要文件是否超过预设体积预算（`SG-DOC-06`）。

默认情况下，`doctor` 同时检查当前仓库和用户主目录下的相关主机配置；如果只想做仓库级检查（例如在 CI 中运行），加 `--no-host` 即可跳过主机侧规则（`SG-DOC-01`、`02`、`04`）。

`doctor` 本身严格只读，不会写入项目文件或修改任何配置。首次通过 `npx` 运行时，npm 可能会将包写入本地 npm 缓存。运行需要 Node.js 24 或更新版本，核心 CLI 零第三方运行时依赖。

## 中途换 Agent 时的可选交接

如果只需要环境排查，完全可以单独使用 `doctor`。针对“任务做到一半换 Agent、不想翻聊天记录从头交代”的场景，Shiftgate 提供了可选的磁盘交接流程。

假设你上午用第一个 Agent 改完了服务端请求校验，但边界测试还没补齐，下午准备换另一个 Agent 接手。你可以先用 `init --dry-run` 预览将要写入的文件，确认后再运行 `init`，在仓库根目录生成 `HANDOFF.md` 并在 `AGENTS.md` 追加交接约定。暂停前，在 `HANDOFF.md` 中记下四项状态：当前停在哪、已验证了什么、下一步动作和验收标准，并附上恢复命令。

交接前运行 `check`，它会只读核对文档结构和可从仓库验证的事实，包括必填字段、时间戳、恢复章节代码块中引用的相对路径是否存在、关键文档中的高置信度密钥特征，同时检查暂停或完成状态下的工作区改动——其他文件有未提交改动时会失败，只有 `HANDOFF.md` 未提交时给出警告（`--strict` 下才会因此返回非零）。新会话冷启动时，用 `coldread` 生成一份阅读提示，引导新 Agent 按顺序只读磁盘文件并附 `file:line` 依据作答。

需要明确边界：`check` 只检查 `last_verified_command` 的文本形态，从不执行命令；`coldread` 评分也只校验回答格式。文档里即使写着“测试通过”，实际测试输出才是证据。

## 招募早期测试：帮我们决定 v0.2.1 做什么

如果你曾在同一个仓库使用过至少两个编码 Agent，且本机为 **Node.js 24+**，欢迎在仓库根目录运行一次只读检查：

```sh
npx --yes shiftgate@0.2.0 doctor
```

我们正在收集真实多 Agent 仓库的首跑反馈——无论是**零命中、没跑成功（含版本或环境问题），还是有具体发现**都欢迎留言。有发现时请附规则编号，并标注属于「真实问题」「合理例外」还是「无法判断」。可直接按下面模板回复评论区，或提交到 [GitHub Discussion](https://github.com/cheah505-cyber/shiftgate/discussions/1) 或 [GitHub Issues](https://github.com/cheah505-cyber/shiftgate/issues)：

```text
Agent 组合：例如 Claude Code + Codex
首跑结果：零命中 / 没跑成功 / 命中 SG-DOC-XX（真实问题 | 合理例外 | 无法判断）
补充意见：可选（如误报原因、漏报场景、希望支持的 Agent 配置路径）
```

请把本机路径、仓库内容、完整日志和任何密钥留在本地，只分享脱敏摘要即可。这些反馈将直接帮助我们确定 Shiftgate v0.2.1 的优先级。

---

# Same Git Commit, Different Contexts: Why Two Coding Agents Diverge

You are on the same repository, on the same Git commit, with a clean working tree. Yet when you start a task with one coding agent in the morning and switch to another in the afternoon—or when two teammates open the same branch in different tools—the two sessions can still begin with different premises.

The split usually happens outside Git's boundary, where tools differ on instruction discovery, user-level config, and global memory. A four-line directory tree illustrates one common mismatch:

```text
workspace/
├── AGENTS.md        # Parent instruction file outside the repo: some agents walk up to it
└── service-a/       # Git root (.git/ lives here)
    └── AGENTS.md    # Repo instruction file: agents bounded by the Git root stop project lookup here
```

In this layout, [Codex](https://learn.chatgpt.com/docs/agent-configuration/agents-md) scopes project-level upward discovery at the Git root (while separately loading global guidance and files along the launch path according to configuration). By contrast, official docs show [Claude Code](https://code.claude.com/docs/en/memory) loading `CLAUDE.md` from the working directory and parent directories (and `AGENTS.md` depending on version and settings), [OpenCode](https://opencode.ai/docs/instructions/) walking `AGENTS.md` from a workspace inside `$HOME` up toward the home directory, and [Gemini CLI](https://geminicli.com/docs/cli/gemini-md/) scanning workspace and parent directories for `GEMINI.md` or configured filenames. The `AGENTS.md` in the tree above illustrates directory boundaries; each tool checks different filenames and precedence rules, so whether it loads that specific file depends on its version and configuration—yet mixing tools on one repo can still split the starting context.

That tension motivated [Shiftgate](https://github.com/cheah505-cyber/shiftgate) v0.2.0: multi-agent workflows want both **cross-session continuity** and **cross-project isolation**. If automatic memory is reused across projects, it can carry old context into a new task, depending on its implementation and configuration. Shiftgate is not a memory store and does not wrap your agents—it focuses on auditing where instructions and config come from, and leaving disk-recoverable state for the next session.

## A Captured Case: `AGENTS.md` Above the Repo

The public Shiftgate v0.2.0 README records one captured `shiftgate doctor` run (with local paths replaced):

```text
shiftgate doctor v0.2.0
Target: /path/to/repo (repo root: /path/to/repo)

[PASS] SG-DOC-01  L0 global instructions
[PASS] SG-DOC-02  Global skills hygiene
[WARN] SG-DOC-03  Parent-directory bubbling & entry conflicts (1 finding)
       - [WARN] parent-instruction-bubbling: /path/to/AGENTS.md
         Hint: Move parent workspace control files to a sibling directory so child repos have no ancestor AGENTS.md/CLAUDE.md.
[PASS] SG-DOC-04  Black-box global memory & Layer-2 gitignore
[PASS] SG-DOC-05  Code-layer runtime boundaries
[PASS] SG-DOC-06  Handoff & summary context budgets

Summary: 0 FAIL, 1 WARN, 5 PASS, 0 SKIP (exit 0)
```

`doctor` flagged `/path/to/AGENTS.md` above the repository root. After moving that file away and rerunning, the warning cleared (`0 FAIL, 0 WARN, 6 PASS`).

This single capture proves something narrow: `doctor` can pinpoint an ancestor instruction file outside the Git root and confirm on a rerun that the warning clears once the layout changes. It is one concrete case, not evidence of how prevalent parent-directory bubbling is across teams.

If a team intentionally shares parent-directory instructions, an `SG-DOC-03` warning is not automatically a bug. Check whether the parent file is meant to govern every child repo underneath, and whether every agent on the team actually reads above the Git root.

## What `doctor` Checks—and Its Limits

`doctor` looks for specific indicators across six rule groups rather than claiming to detect every form of contamination:

- **Context leakage and entry conflicts**: signs of global instruction contamination (`SG-DOC-01`), duplicated global skills, broken symlinks, or repo-skill leakage (`SG-DOC-02`), parent-directory bubbling and dual-entry conflicts such as substantive `AGENTS.md` plus `CLAUDE.md` (`SG-DOC-03`), and global memory writer patterns (`SG-DOC-04`).
- **Workspace and runtime pollution**: missing or incomplete global Git ignore baselines (`SG-DOC-04`), and mixed runtime signals such as mixed lockfiles or stray `Bun.*` and `Deno.*` APIs (`SG-DOC-05`).
- **File size budgets**: whether entry, handoff, and summary files exceed configured size budgets (`SG-DOC-06`).

By default, `doctor` checks the current repository and relevant host configuration under your home directory. Passing `--no-host` skips host-side rules (`SG-DOC-01`, `02`, `04`) when you only want repository checks, such as in CI.

`doctor` itself is strictly read-only—it writes no project files and edits no configuration. On first use, `npx` may write the downloaded package into your local npm cache. Shiftgate requires Node.js 24 or newer and has zero third-party runtime dependencies.

## Optional Handoff for Mid-Task Switches

You can use `doctor` on its own without adopting handoff files. For switching agents mid-task without pasting chat logs or repeating investigation, Shiftgate provides an optional disk-based handoff flow.

Suppose you spend the morning using one agent to refactor request validation in an API service, then pause before finishing edge-case tests to switch to another agent in the afternoon. Preview changes first with `init --dry-run`, then run `init` to write a minimal `HANDOFF.md` at the repo root and append a handoff section to `AGENTS.md`. Before pausing, record four essentials in `HANDOFF.md`: where work paused, what was verified, the next step, and acceptance criteria, along with recovery commands.

Before handing off, `check` runs read-only checks on document structure and repo-verifiable facts—required fields, timestamps, high-confidence secret patterns, whether relative paths referenced in recovery-section code blocks exist, and working-tree changes under `PAUSED` or `COMPLETE` (failing if other files are dirty, and warning if only `HANDOFF.md` is uncommitted, which exits non-zero only under `--strict`). When the next session starts fresh, `coldread` generates a reading prompt telling the incoming agent to read the on-disk files in order and cite `file:line` evidence.

Keep the limits explicit: `check` inspects the text of `last_verified_command` without executing it, and `coldread` scoring checks answer form only. When a document claims tests passed, actual test output remains the evidence.

## Help Test v0.2.0 and Shape v0.2.1

If you have used at least two coding agents in the same repository and have **Node.js 24+**, try a read-only check from your repository root:

```sh
npx --yes shiftgate@0.2.0 doctor
```

We are collecting real-world first-run results—**zero findings, failed runs (including Node or environment issues), and reported findings** are all welcome. For findings, include the rule ID and label each as a **real issue**, **reasonable exception**, or **cannot tell**. Reply in the comments, post in the [GitHub Discussion](https://github.com/cheah505-cyber/shiftgate/discussions/1), or open an item on [GitHub Issues](https://github.com/cheah505-cyber/shiftgate/issues) using this template:

```text
Agents: e.g. Claude Code + Codex
First run: zero findings / failed to run / SG-DOC-XX (real issue | reasonable exception | cannot tell)
Notes (optional): false positives, missed cases, or agent config paths to support
```

Please keep local paths, repository contents, full logs, and secrets on your own machine—share only the redacted summary. Your feedback will directly help set priorities for Shiftgate v0.2.1.
