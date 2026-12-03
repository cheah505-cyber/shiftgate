---
handoff_version: "2"
status: "PAUSED"
updated_at: "2026-12-03T15:14:46+08:00"
work_unit_id: "SG-009-V020-RELEASED"
phase: "Shiftgate v0.2.0 released; seed-trial recruitment started"
owner: "none"
session_id: "none"
lease_until: "none"
active_branch: "main"
current_file: "HANDOFF.md"
next_action_file: "HANDOFF.md"
next_action_anchor: "## 2. Next Action & Acceptance"
next_action: "Owner checks comments daily; collect seed trials and validate the optional manual instruction-file record"
acceptance: "At least half of the 5–10 seed trials find one real contamination issue on first run, and false-positive rules are triaged for v0.2.1"
last_verified_at: "2026-12-03T10:22:30+08:00"
last_verified_command: "node bin/shiftgate.mjs check ."
started_at: "none"
touched_paths: "none"
blocked_by: "none"
running_processes: "none"
external_responsibilities: "none"
work_started_from: "60f03ebee21fa4e2179ae5e5c182de6a18b41e47"
monitoring_provider: "none"
monitoring_target: "none"
expected_interval_minutes: "none"
stale_after_minutes: "none"
---

# Shiftgate — Handoff

## 0. 接管状态
- 状态：`PAUSED`
- 工作单元：`SG-009-V020-RELEASED`
## 1. 最后完成
- See §1 Pause Point.
## 2. 精确暂停点
- See §1 Pause Point.
## 3. 当前工作现场
- See §1 Pause Point and §5 Open Risks.
## 4. 下一动作与验收
- 2026-12-03: See §2 Next Action & Acceptance.
## 5. 未决与风险
- See §5 Open Risks.
## 6. 最近验证
- See §4 Last Verification.
## 7. 恢复命令
- See §3 Recovery Commands.

## 1. Pause Point

- Shiftgate **v0.2.0** was published on GitHub and npm; the release tag points to `e65c9b3`. README clarification commit `1f97e21` was pushed to `main`.
- `AGENTS.md` read order includes optional untracked `NOTES.local.md` as item 4.
- GitHub Actions CI passed on both `main` (run `46889885728`) and `v0.2.0` (run `46889886495`).
- Cold-cache `npx --yes shiftgate` was verified end-to-end in a clean temporary directory outside the workspace (`--version`, `doctor`, `init`, `check`, `coldread`).
- The reviewed Chinese and English project article and trial invitation are saved together in `docs/SHIFTGATE-V020-ARTICLE.md`, originally copied from the owner's final supplied draft and later updated with Discussion links. Publication status is recorded below; trial results are not yet verified.
- [GitHub seed-trial Discussion #1](https://github.com/cheah505-cyber/shiftgate/discussions/1) is published. The owner manually published a [Reddit recruitment comment](https://www.reddit.com/r/ChatGPTCoding/comments/1y92fp4/comment/19tjljqap15mr/); the browser showed the comment, trial command, and Discussion link. No seed-trial results have been verified.
- The owner approved committing and pushing this handoff and the article. Obtain approval before any further publication or external-service changes.
- 2026-12-03: Added the GitHub Discussion link to both article languages. With owner approval, published in order: [掘金](https://juejin.cn/spost/7714709418308157503) (success screen), [CSDN](https://blog.csdn.net/WillCheah/article/details/171812513) (success screen, under review), and [dev.to](https://dev.to/willcheah/same-git-commit-different-contexts-why-two-coding-agents-diverge-378j) (published article page). GitHub Discussion API reported zero comments before publication; Reddit feedback remains unverified because the reader does not support the site.
- 2026-12-03: [Reid's dev.to comment](https://dev.to/willcheah/same-git-commit-different-contexts-why-two-coding-agents-diverge-378j#comment-3ngk8) proposed comparing instruction files actually loaded by outgoing and incoming agents; a reply was posted. The owner chose a manual, optional handoff record as a candidate for future iteration, with evidence provenance distinguishing observed loads, inferred files, and unknowns. Continue collecting user opinions in comments; do not count the suggestion as a completed seed trial or commit it to v0.2.1 without validation.
- 2026-12-03: Read-only Shiftgate pilot: this OpenCode session received both the workspace-parent and project `AGENTS.md` as session instructions. The owner supplied a Codex desktop session's self-report: it saw the project instruction in a user message and could not determine whether the parent file was automatically loaded. These are different evidence types, not proof the parent was excluded. Defer deeper verification unless user feedback or an actual conflict warrants it; do not count this as an external seed trial.

## 2. Next Action & Acceptance

1. The owner checks comments manually each day; collect feedback from the three articles, Reddit, and GitHub Discussion when provided, and check CSDN review status. Record zero findings, failed runs, and per-finding labels (`real` / `expected exception` / `unclear`).
2. Collect 5–10 first-run results from developers who use at least two coding agents in the same repository. Record the recruitment source and whether each person completed the run.
3. Confirm AHP retirement with the project owner before archiving `agent-handoff-protocol` and deprecating `agent-handoff-cli` on npm. The AHP main checkout was clean at last inspection, and previously reported edits could not be verified.
4. Scope `v0.2.1` from seed-trial feedback plus two small housekeeping items: strip leading `./` from `package.json` `bin.shiftgate`, and bump CI actions (`actions/checkout`, `actions/setup-node`) off the Node 20 deprecation warning.
5. Gather comments on the optional manual instruction-file record; validate demand and how evidence can be recorded before prioritizing implementation. Acceptance for any future design: distinguish observed, inferred, and unknown; do not claim inferred files were actually loaded.
6. At the next session, resume the seed-trial collection; the owner checks comments manually every day. No automatic monitoring is configured.

Acceptance: at least half of the seed trials discover one real hidden contamination issue on the first `doctor` run, and the noisiest default rule (if any) is identified before shipping `v0.2.1`.

## 3. Recovery Commands

```bash
node --test
node bin/shiftgate.mjs check .
npx --yes shiftgate --version
git status -sb
```

## 4. Last Verification

- 2026-12-03 before publication: `git diff --check` passed; a Python assertion found exactly two Discussion links in the bilingual article.
- 2026-12-03: Browser showed 掘金 publication success, CSDN publication success pending review, and the live dev.to article page. Chinese editor content and English preview were checked against the saved draft before publication.
- 2026-12-03: Before commit `60f03eb`, `node --test` reported 86 PASS. After the push, `node bin/shiftgate.mjs check . --strict` reported 9 PASS, 0 WARN, 0 FAIL on the clean worktree. The parent offline memory check passed locally with remote state unverified.
- 2026-12-03: `git status -sb` showed `main...origin/main`, modified `HANDOFF.md`, and untracked `docs/SHIFTGATE-V020-ARTICLE.md`. README commit `1f97e21` was pushed; Reddit's displayed comment contained the trial command and Discussion link. `check .` fails `GIT_STATE` for the untracked article under `PAUSED`; no new functional tests were run.
- 2026-12-03: the saved article matched the owner's supplied draft byte-for-byte (`cmp` exit 0). `git diff --check` passed. `node bin/shiftgate.mjs check .` returned **8 PASS, 1 FAIL (exit 1)** because the article is untracked while the handoff is `PAUSED`.
- 2026-12-03: `npm view shiftgate@0.2.0 version --json` returned `["0.2.0"]`. The article was checked against the release README, relevant code and four Agent documentation pages; its final bilingual draft was reviewed in chat. No new functional tests were run for the article.
- Local takeover verification on 2026-12-02: `node --test` reported **86 PASS, 0 FAIL, 0 SKIP**. Before commit, `check --strict` reported **8 PASS, 1 WARN, 0 FAIL (exit 1)** for the uncommitted `HANDOFF.md`.
- `node --test` (on `e65c9b3`) → **86 PASS, 0 FAIL, 0 SKIP**.
- `node bin/shiftgate.mjs check . --strict` (on clean `e65c9b3`) → **9 PASS, 0 WARN, 0 FAIL (exit 0)**.
- GitHub Actions CI (`main` run `46889885728` and `v0.2.0` run `46889886495`) → **PASS** (`node --test`, `check --strict`, `doctor --no-host --strict`).
- Live npm registry + cold-cache `npx --yes shiftgate` in a clean temp repo:
  - `npx --yes shiftgate --version` → `shiftgate 0.2.0`
  - `npx --yes shiftgate doctor --no-host --strict` → **3 PASS, 3 SKIP, 0 WARN, 0 FAIL (exit 0)**
  - `npx --yes shiftgate doctor --strict` → **6 PASS, 0 WARN, 0 FAIL (exit 0)**
  - `npx --yes shiftgate init` → `check` (**0 FAIL, 1 WARN** before first commit) → `check --strict` (**8 PASS, 1 SKIP, 0 FAIL** after commit) → `coldread` OK.

## 5. Open Risks

- Reddit's rich-text editor dropped most characters during automated typing; the owner pasted and published manually. Check the complete editor content before any future submission. The local geckodriver session was closed; browser login persistence is unverified.
- In this checkout, `doctor --strict` reports the expected `SG-DOC-03` warning because the parent directory has its own `AGENTS.md`. Verify doctor rules from a worktree or clone outside such a directory.
- Native macOS and Windows runs are `UNVERIFIED`.
- `npm` 12 prints a benign normalization warning for `"./bin/shiftgate.mjs"` during publish (`bin.shiftgate` is preserved as `"bin/shiftgate.mjs"` in registry metadata); clean it up in `v0.2.1`.
- Deferred until after seed trials: the Node engine floor, the `SG-DOC-01` / `02` / `04` heuristics, `.gitignore`-aware scans, and stricter `coldread score` evidence.
