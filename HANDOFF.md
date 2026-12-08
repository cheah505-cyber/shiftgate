---
handoff_version: "2"
status: "PAUSED"
updated_at: "2026-12-08T18:35:44+08:00"
work_unit_id: "SG-010-DOC03-SAFETY-DRAFT"
phase: "0.2.3 shipped; workspace flattened; AHP retired; 84-repo survey done; pilot open"
owner: "none"
session_id: "none"
lease_until: "none"
active_branch: "main"
current_file: "HANDOFF.md"
next_action_file: "HANDOFF.md"
next_action_anchor: "## 2. Next Action & Acceptance"
next_action: "Decide whether to publish the survey as an article and whether 0.2.4 fixes the four SG-DOC-05/03 defects it found; the 掘金 draft waits for the restriction to lift"
acceptance: "All four dev.to, three CSDN and three 掘金 articles carry the migration note, the pilot records 5 participants with evidence types, and any release needs separate owner approval"
last_verified_at: "2026-12-08T18:35:44+08:00"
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

## 2. 精确暂停点

- 2026-12-08：实测数据已出，等 owner 决定是否成文、是否发 0.2.4；掘金第三篇仍受发文限制。细节见 §1 Pause Point。

## 3. 当前工作现场

- 2026-12-08：工作树有未提交改动（`INDEX.md`、`docs/REPO-SURVEY-2026-12.md`、`tools/survey/`），提交需 owner 确认。

## 4. 下一动作与验收

- 2026-12-08：先定是否发布实测文章与 0.2.4 修复范围，再动掘金草稿与试点。验收标准见 §2。

## 5. 未决与风险

- 2026-12-08：掘金账号临时限制发文（草稿已存说明）；实测只覆盖 3 条仓库级规则，`parent-instruction-bubbling` 未被触发；AI 安全设计仍是草稿。详见 §5 Open Risks。

## 6. 最近验证

- 2026-12-08：`node --test` 91 pass；`doctor` 0 FAIL / 0 WARN；`check . --strict` 仅 GIT_STATE FAIL（未提交改动），提交后应恢复 0 FAIL。

## 7. 恢复命令

- 2026-12-08：见 §3 的代码块；工作区门禁在 `../_control` 内运行。

## 1. Pause Point

- **Releases**: `0.2.0` → `0.2.1` (SG-DOC-03 hint wording) → `0.2.2` (optional `## 4. Instruction sources` template section) → `0.2.3` (TIMESTAMPS extensions) are all published on npm and GitHub with annotated tags and releases. Each was verified by matching the npm `dist.shasum` against a local `npm pack` and by a cold-cache `npx` run.
- **0.2.3 content**: `last_verified_at` later than `updated_at` now FAILs; an `ACTIVE` handoff untouched for 30 days WARNs; a free-form `last_verified_at` is ignored so optional fields stay unvalidated. `docs/CONVERGENCE-DECISION.md` §7 maps all 12 AHP gates to carried, dropped, or deferred (leases wait for Level 2, with a written trigger).
- **Workspace flattened**: `~/Projects` is now a plain container. The only repository inside is `_control/`, whose root *is* the governance root (required by `check_handoff.py`). Its private remote is `cheah505-cyber/projects-agent-workspace`; the legacy history was joined with `git merge -s ours --allow-unrelated-histories` and fast-forward pushed. CI runs ubuntu + windows on actions v7 and is green.
- **Mistake worth remembering**: a duplicate `projects-workspace` repository was created before checking `gh repo list`; the owner deleted it. Always list existing repositories before creating one.
- **AHP retired**: `agent-handoff-protocol` is archived, `agent-handoff-cli` is deprecated with a pointer to Shiftgate, and the local checkout is gone. Its one unpushed commit was exported to `/home/will/backups/ahp-9278618.patch` and verified to apply on a fresh clone.
- **Retirement notices**: GitHub `README.md` and `README.zh-CN.md`, the repository description, and the npm deprecation banner all state the move. Published articles: dev.to 4/4, CSDN 3/3, 掘金 2/3 — the third is blocked by the site's temporary posting restriction and its draft already holds the note.
- **Article threads adopted**: `docs/ARTICLE-THREADS.md` lists the dev.to IDs with counts (38 / 2 / 4 / 22), the CSDN / 掘金 / Reddit / LinkedIn / 安全客 channels, and the reply rules. As of the last check no reply was owed, so nothing was posted.
- **Pilot**: a version-agnostic call sits in [Discussion #1](https://github.com/cheah505-cyber/shiftgate/discussions/1#discussioncomment-20225781) and as [dev.to 3o88g](https://dev.to/willcheah/comment/3o88g). No participant has reported back yet.
- **Earlier dev.to work**: replies `3o86j` (intent vs. evidence) and `3o88g` (pilot invite) are published; the shiftgate article carries a dated update note while its 0.2.0 capture stays as recorded.
- **Host hygiene**: `bin/shiftgate.mjs` executable bit restored, `~/.config/git/ignore` recreated with `core.excludesFile`, and the 8 duplicate symlinks under `~/.codex/skills` removed after recording their targets. `doctor` reports 0 WARN on this machine.
- **84-repo survey**: `docs/REPO-SURVEY-2026-12.md` records `doctor` v0.2.3 over 84 public repositories (`tools/survey/` reproduces it). 254 findings, all 254 re-verified on disk; only 5 are worth fixing, 246 are the default `allowedRuntimes: ["node"]` policy firing on repositories that ship Bun or Deno, and 3 contradict the maintainer's intent. Four concrete defects are listed there for `0.2.4`; none is implemented.
- **This environment**: mise shims fail under the ZCode AppImage — prefix `node`/`npm` with `env -u APPIMAGE` or call the Node 24 binary directly. Python reports `sys.executable` as the AppImage path, so workspace tests need `PYTHONEXECUTABLE` absent. Browser work needs Chrome running; the extension reconnects by itself once it is.

## 2. Next Action & Acceptance

`0.2.3` is released and the survey is written up; the open work is a decision on its findings, content maintenance, and the pilot.

0. Decide whether the survey becomes an article and whether `0.2.4` fixes the four defects in `docs/REPO-SURVEY-2026-12.md`. No code change or release without that decision.
1. Publish the saved 掘金 draft for `7712966444408995874` once the account restriction lifts. Do not retry in a loop: repeated attempts are what triggered it.
2. Collect pilot answers from [Discussion #1](https://github.com/cheah505-cyber/shiftgate/discussions/1#discussioncomment-20225781) and [3o88g](https://dev.to/willcheah/comment/3o88g). Record how long the section took, rows filled, the evidence type per `observed` entry, and any label changed after review. A deliberately deleted section counts as an answer.
3. Continue collecting seed-trial outcomes from the Discussion, Reddit, and article comments, recording zero findings, failed runs, and per-finding labels.
4. Re-run `doctor` after Omarchy upgrades: the installer may recreate the removed `~/.codex/skills` symlinks.

Acceptance: every listed article carries the migration note, and the pilot records 5 participants with evidence types and reviewer label checks. No further release without separate owner approval.

## 3. Recovery Commands

```bash
node --test
node bin/shiftgate.mjs check . --strict
node bin/shiftgate.mjs doctor
git status -sb
```

The workspace gates live one level up: `cd ../_control && python3 -m unittest discover -s tests` and `python3 tools/check_project_memory.py`. The handoff closure check is `python3 -I ../_control/tools/check_handoff.py`.

## 4. Last Verification

- 2026-12-08 end of session (Node 24.23.0): `node --test` → 91 pass, 0 fail; `check . --strict` → 0 FAIL, 0 WARN, 9 PASS; `doctor` → 0 FAIL, 0 WARN, 6 PASS; the v2 closure check → strict PASS with the tree clean and ahead/behind 0/0; CI on `5e020e4` and the workspace CI on `931f49c` → success.
- 2026-12-08 `0.2.3` release: registry `latest=0.2.3`, shasum `88d92dbcf5301028dbab539b8c813687bd107445` (matches the local build), `gitHead=5e020e4`; cold-cache fixtures produced the expected FAIL, WARN, and PASS for the two new rules.
- 2026-12-08 articles: dev.to bodies start with the dated note (`edited_at` 07:45Z); CSDN public pages show it as the first paragraph; 掘金 articles 1 and 2 show it and their `mtime` advanced, article 3 unchanged with the restriction message captured.
- 2026-12-08 workspace: `_control` 40 Python tests OK, its CI green on both platforms, `网安` closure PASS, and `gh repo list` shows five repositories (four active, one archived).
- 2026-12-08 survey: 84/84 sampled repositories cloned with no failures; 17 produced findings, 67 were clean; 254 findings across 5 codes, 254/254 re-verified on disk by `tools/survey/aggregate.mjs`; `node --test` → 91 pass, `doctor` → 0 FAIL / 0 WARN, and `check . --strict` FAILs only `GIT_STATE` while the survey files are uncommitted.
- Earlier releases remain `UNVERIFIED` for macOS and Windows native runs; nothing in this repo assumes otherwise.

## 5. Open Risks

- The 掘金 account is temporarily restricted from posting; the third article's note is saved in its draft but unpublished.
- `docs/AI-SAFETY-DESIGN.md` is still a draft. It is not an approved roadmap and no feature from it has been validated with users.
- Publishing needs the owner's npm OTP (`auth-and-writes` 2FA). It must be entered in the owner's terminal, never in chat.
- Removing the `~/.codex/skills` symlinks assumes Codex reads `~/.agents/skills`; the Omarchy installer may restore them.
- Agent sessions started before the flattening may still hold the old parent rules until they restart.
- Deferred: `SG-DOC-01` / `02` / `04` heuristics, Reddit/browser verification limits, and the Level 2 lease tier.
- The survey is one star-sorted sample on one day: it says nothing about `parent-instruction-bubbling` (never exercised), nothing about `check` (no sampled repo has `HANDOFF.md`), and its "actionable" column is judgment, not measurement.
