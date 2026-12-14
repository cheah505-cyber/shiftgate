---
handoff_version: "2"
status: "PAUSED"
updated_at: "2026-12-14T12:18:06+08:00"
work_unit_id: "SG-010-DOC03-SAFETY-DRAFT"
phase: "0.2.4 released; article live on dev.to and CSDN; 掘金 held by the restriction"
owner: "none"
session_id: "none"
lease_until: "none"
active_branch: "main"
current_file: "HANDOFF.md"
next_action_file: "HANDOFF.md"
next_action_anchor: "## 2. Next Action & Acceptance"
next_action: "Check GitHub Discussion #1 for pilot trial results; monitor dev.to for follow-ups and resume the two 掘金 publishing steps only after the account restriction lifts"
acceptance: "Both 掘金 items are published and verified on their public pages, the pilot records 5 participants with evidence types, and any further release needs separate owner approval"
last_verified_at: "2026-12-10T08:16:10+08:00"
last_verified_command: "node --test"
started_at: "none"
touched_paths: "none"
blocked_by: "none"
running_processes: "none"
external_responsibilities: "none"
work_started_from: "6d0779bd8e440461d5534e889b65f551e7188c8f"
monitoring_provider: "none"
monitoring_target: "none"
expected_interval_minutes: "none"
stale_after_minutes: "none"
---

# Shiftgate — Handoff

## 0. 接管状态

- 状态：`PAUSED`；工作单元：`SG-010-DOC03-SAFETY-DRAFT`
- 读序：`AGENTS.md` → `INDEX.md` → 本文件 → `NOTES.local.md`（私有，未跟踪）
- 本文件是当前状态的唯一事实源；本节是导航，英文同名章节是细节

## 1. 最后完成

- 2026-12-08：`0.2.3` 发布（npm + tag + GitHub Release）；工作区拍平到 `_control`；AHP 退役收尾完成。
- 2026-12-08：84 个公开仓库实测完成，254 条命中全部在磁盘上复核，结论写入 `docs/REPO-SURVEY-2026-12.md`。
- 2026-12-08：`0.2.4` 代码、测试与文档就绪（同批复测 254 → 17 条）。
- 2026-12-08：`0.2.4` 已发布（npm latest + tag `v0.2.4` + GitHub Release）；实测文章已发于 dev.to（`5213804`）与 CSDN（`172059011`）。
- 2026-12-10：核对五篇 dev.to 和两篇掘金文章的公开评论状态；唯一新增的 dev.to 留言已回复并公开验证。
- 2026-12-14：复查 5 篇 dev.to 文章；Heinrich 的新评论已回复并经公开 API 确认，其余无新增。掘金、CSDN、Reddit、LinkedIn 和安全客本次未能核实评论。

## 2. 精确暂停点

- 2026-12-14：Heinrich 的[后续评论](https://dev.to/heinrichneb/comment/3p3hc)已由 [3p6ej](https://dev.to/willcheah/comment/3p6ej) 回复；dev.to 试点串没有新增实测反馈。
- 掘金旧文迁移说明已有草稿；实测文章**尚未**建草稿。发文限制是否已解除，本次未核实；试点仍待收集实测结果。细节见 §1 Pause Point。

## 3. 当前工作现场

- 2026-12-12：`main` 仅有 `HANDOFF.md` 和 `docs/ARTICLE-THREADS.md` 的本地交接更新。

## 4. 下一动作与验收

- 2026-12-12：下一步核对 GitHub Discussion #1 的试点反馈，并在 dev.to 有新实测反馈时记录；验收目标为 5 位参与者及其证据类型。掘金解限后再发旧文迁移说明和实测文章，并逐篇核对公开页面。链接和验收标准见 §2。

## 5. 未决与风险

- 2026-12-08：掘金账号临时限制发文（一篇草稿已存，另一篇未建）；实测只覆盖 3 条仓库级规则，`parent-instruction-bubbling` 未被触发；`NVIDIA/auto-ontology` 的有意拆分无法自动判定；AI 安全设计仍是草稿。详见 §5 Open Risks。

## 6. 最近验证

- 2026-12-12：dev.to 五篇评论数仍为 `40 / 2 / 4 / 22 / 0`；两篇掘金文章均为 0。其他渠道的核实限制见 §4 Last Verification。最近一次 `node --test` 为 2026-12-10，96 pass、0 fail。

## 7. 恢复命令

- 2026-12-14：见 §3 的代码块；工作区门禁已迁移至 AgentCarry（`ac doctor --workspace ~/Projects`），原 `../_control` 已本地退役。

## 1. Pause Point

- **Releases**: `0.2.0` → `0.2.1` (SG-DOC-03 hint wording) → `0.2.2` (optional `## 4. Instruction sources` template section) → `0.2.3` (TIMESTAMPS extensions) → `0.2.4` (runtime policy and two rule fixes) are all published on npm and GitHub with annotated tags and releases. Each was verified by matching the npm `dist.shasum` against a local `npm pack` and by a cold-cache `npx` run.
- **0.2.3 content**: `last_verified_at` later than `updated_at` now FAILs; an `ACTIVE` handoff untouched for 30 days WARNs; a free-form `last_verified_at` is ignored so optional fields stay unvalidated. `docs/CONVERGENCE-DECISION.md` §7 maps all 12 AHP gates to carried, dropped, or deferred (leases wait for Level 2, with a written trigger).
- **Workspace flattened**: `~/Projects` is now a plain container. The only repository inside is `_control/`, whose root *is* the governance root (required by `check_handoff.py`). Its private remote is `cheah505-cyber/projects-agent-workspace`; the legacy history was joined with `git merge -s ours --allow-unrelated-histories` and fast-forward pushed. CI runs ubuntu + windows on actions v7 and is green.
- **Mistake worth remembering**: a duplicate `projects-workspace` repository was created before checking `gh repo list`; the owner deleted it. Always list existing repositories before creating one.
- **AHP retired**: `agent-handoff-protocol` is archived, `agent-handoff-cli` is deprecated with a pointer to Shiftgate, and the local checkout is gone. Its one unpushed commit was exported to `/home/will/backups/ahp-9278618.patch` and verified to apply on a fresh clone.
- **Retirement notices**: GitHub `README.md` and `README.zh-CN.md`, the repository description, and the npm deprecation banner all state the move. Published articles: dev.to 4/4, CSDN 3/3, 掘金 2/3 — the third is blocked by the site's temporary posting restriction and its draft already holds the note.
- **Article threads**: `docs/ARTICLE-THREADS.md` tracks dev.to and other channels. On 2026-12-14, Heinrich's follow-up `3p3hc` was answered by `3p6ej`, confirmed in the public API. Other channels were not verified this time.
- **Pilot**: a version-agnostic call sits in [Discussion #1](https://github.com/cheah505-cyber/shiftgate/discussions/1#discussioncomment-20225781) and as [dev.to 3o88g](https://dev.to/willcheah/comment/3o88g). No trial result appeared on dev.to as of 2026-12-12; GitHub was not checked in this pass.
- **Earlier dev.to work**: replies `3o86j` (intent vs. evidence) and `3o88g` (pilot invite) are published; the shiftgate article carries a dated update note while its 0.2.0 capture stays as recorded.
- **Host hygiene**: `bin/shiftgate.mjs` executable bit restored, `~/.config/git/ignore` recreated with `core.excludesFile`, and the 8 duplicate symlinks under `~/.codex/skills` removed after recording their targets. `doctor` reports 0 WARN on this machine.
- **84-repo survey**: `docs/REPO-SURVEY-2026-12.md` records `doctor` v0.2.3 over 84 public repositories (`tools/survey/` reproduces it). 254 findings, all 254 re-verified on disk; only 5 are worth fixing, 246 are the default `allowedRuntimes: ["node"]` policy firing on repositories that ship Bun or Deno, and 3 contradict the maintainer's intent.
- **0.2.4 published**: registry `latest=0.2.4`, shasum `74eb6c6e418a18a121b6d4850f1eb54ad127a2ae`, `gitHead=eb335de`, tag `v0.2.4`, GitHub Release published at 10:57Z. A cold-cache `npx` run confirms a repository shipping `bun.lock` is clean by default while an explicit `allowedRuntimes: ["node"]` still reports it. The survey article is live at [dev.to](https://dev.to/willcheah/254-findings-100-accurate-2-actionable-35g7) (`5213804`) and [CSDN](https://blog.csdn.net/WillCheah/article/details/172059011) (`172059011`).
- **掘金 state, stated precisely**: only the older migration-note draft (`7712966444408995874`) exists. The survey article has **no 掘金 draft yet** — it has to be created after the restriction lifts. Both are listed in `docs/ARTICLE-THREADS.md` with that distinction.
- **This environment**: mise shims fail under the ZCode AppImage — prefix `node`/`npm` with `env -u APPIMAGE` or call the Node 24 binary directly. Python reports `sys.executable` as the AppImage path, so workspace tests need `PYTHONEXECUTABLE` absent. Browser work needs Chrome running; the extension reconnects by itself once it is. The survey clones were deleted after the release; `tools/survey/run.sh` recreates them (about 1.4 GB).

## 2. Next Action & Acceptance

`0.2.4` is released and the survey article is live on dev.to and CSDN. No article reply is pending on the verified threads; the next work is pilot follow-up and, once the account restriction lifts, 掘金 publishing.

1. Collect pilot answers from [Discussion #1](https://github.com/cheah505-cyber/shiftgate/discussions/1#discussioncomment-20225781) and [3o88g](https://dev.to/willcheah/comment/3o88g). Record how long the section took, rows filled, the evidence type per `observed` entry, and any label changed after review. A deliberately deleted section counts as an answer.
2. Once the 掘金 restriction lifts: publish the saved migration-note draft, then create and publish a 掘金 copy of the survey article from `docs/REPO-SURVEY-ARTICLE.zh-CN.md`. Do not retry in a loop: repeated attempts are what triggered the restriction.
3. Check the dev.to threads with the command in `docs/ARTICLE-THREADS.md` for new comments, including any follow-up to [reply `3p6ej`](https://dev.to/willcheah/comment/3p6ej); check other channels when access permits.
4. Re-run `doctor` after Omarchy upgrades: the installer may recreate the removed `~/.codex/skills` symlinks.

Acceptance: registry `latest=0.2.4` matching the local build, the article's every number traceable, every listed article carries the migration note, and the pilot records 5 participants with evidence types. No further release without separate owner approval.

## 3. Recovery Commands

```bash
node --test
node bin/shiftgate.mjs check . --strict
node bin/shiftgate.mjs doctor
git status -sb
```

Workspace-level checks are handled by AgentCarry: `ac doctor --workspace ~/Projects` and `ac prime --changed` (legacy `../_control` was retired locally on 2026-12-14; historical archive remains at `cheah505-cyber/projects-agent-workspace`).

## 4. Last Verification

- 2026-12-08 end of session (Node 24.23.0): `node --test` → 91 pass, 0 fail; `check . --strict` → 0 FAIL, 0 WARN, 9 PASS; `doctor` → 0 FAIL, 0 WARN, 6 PASS; the v2 closure check → strict PASS with the tree clean and ahead/behind 0/0; CI on `5e020e4` and the workspace CI on `931f49c` → success.
- 2026-12-08 `0.2.3` release: registry `latest=0.2.3`, shasum `88d92dbcf5301028dbab539b8c813687bd107445` (matches the local build), `gitHead=5e020e4`; cold-cache fixtures produced the expected FAIL, WARN, and PASS for the two new rules.
- 2026-12-08 articles: dev.to bodies start with the dated note (`edited_at` 07:45Z); CSDN public pages show it as the first paragraph; 掘金 articles 1 and 2 show it and their `mtime` advanced, article 3 unchanged with the restriction message captured.
- 2026-12-08 workspace: `_control` 40 Python tests OK, its CI green on both platforms, `网安` closure PASS, and `gh repo list` shows five repositories (four active, one archived).
- 2026-12-08 survey: 84/84 sampled repositories cloned with no failures; 17 produced findings, 67 were clean; 254 findings across 5 codes, 254/254 re-verified on disk by `tools/survey/aggregate.mjs`; `node --test` → 91 pass, `doctor` → 0 FAIL / 0 WARN, and `check . --strict` FAILs only `GIT_STATE` while the survey files are uncommitted.
- 2026-12-08 `0.2.4`: registry `latest=0.2.4`, shasum `74eb6c6e418a18a121b6d4850f1eb54ad127a2ae` (matches a fresh `npm pack` of the published tarball), `gitHead=eb335de`, tag and GitHub Release both published; `node --test` → 96 pass; the same 84 clones re-scanned → 17 findings in 9 repositories, 17/17 re-verified; `doctor` → 0 FAIL / 0 WARN.
- 2026-12-08 articles: dev.to `5213804` is listed by the public API and renders the table, the limits section, and the `npx --yes shiftgate@0.2.4 doctor` snippet; CSDN `172059011` shows the same title, table, and snippet on its public page. The 掘金 copies do not exist yet.
- 2026-12-08T11:06Z comments: the public API returned 38 / 2 / 4 / 22 / 0 across the five dev.to articles; the newest non-own comment is `3o8a4` at 06:59Z and nothing is owed. One fetch for `5124228` returned an empty body and succeeded on retry, so treat a single empty response as transient.
- 2026-12-08 final state: CI on `b84fcae` → success; `_control`, `网安`, and `shiftgate` all report `main...origin/main` with nothing uncommitted.
- 2026-12-10T00:08Z comment check: all five dev.to public API requests returned HTTP 200, with nested counts `39 / 2 / 4 / 22 / 0`. The only new comment, `3obk6` by `heinrichneb`, had no replies; its permalink returned HTTP 200. Both tracked 掘金 public pages reported `comment_count=0`. CSDN (HTTP 521 after retry), Reddit (HTTP 403), LinkedIn (no stable URL), and 安全客 (account dashboard) remain `UNVERIFIED`.
- 2026-12-10T00:14:04Z dev.to reply: the page showed the new reply as `willcheah`; the public API returned HTTP 200 and confirmed `3og8e` as the sole direct reply to `3obk6`.
- 2026-12-10 closeout: all five dev.to API requests returned HTTP 200 with nested counts `40 / 2 / 4 / 22 / 0`; `node --test` on Node v24.23.0 → 96 pass, 0 fail.
- 2026-12-12 comment check: four dev.to API requests returned HTTP 200; `5119922` returned HTTP 429, but its public page (HTTP 200) showed the same two November 26 comments. Counts remain `40 / 2 / 4 / 22 / 0`; `3og8e` has no follow-up and `3o88g` still has only the acknowledgment `3o8a4`. Both tracked 掘金 pages returned HTTP 200 with `comment_count=0`. CSDN (HTTP 521), Reddit (HTTP 403 after redirect to login), LinkedIn (no stable URL), and 安全客 (account dashboard) remain `UNVERIFIED`.
- 2026-12-12 handoff: `git diff --check` passed; `node bin/shiftgate.mjs check .` returned 8 PASS and 1 FAIL (`GIT_STATE`: `docs/ARTICLE-THREADS.md` is uncommitted under `PAUSED`).
- Earlier releases remain `UNVERIFIED` for macOS and Windows native runs; nothing in this repo assumes otherwise.

## 5. Open Risks

- The 掘金 account is temporarily restricted from posting; the third article's note is saved in its draft but unpublished.
- `docs/AI-SAFETY-DESIGN.md` is still a draft. It is not an approved roadmap and no feature from it has been validated with users.
- Publishing needs the owner's npm OTP (`auth-and-writes` 2FA). It must be entered in the owner's terminal, never in chat.
- Removing the `~/.codex/skills` symlinks assumes Codex reads `~/.agents/skills`; the Omarchy installer may restore them.
- Agent sessions started before the flattening may still hold the old parent rules until they restart.
- Deferred: `SG-DOC-01` / `02` / `04` heuristics, Reddit/browser verification limits, and the Level 2 lease tier.
- The survey is one star-sorted sample on one day: it says nothing about `parent-instruction-bubbling` (never exercised), nothing about `check` (no sampled repo has `HANDOFF.md`), and its "actionable" column is judgment, not measurement.
