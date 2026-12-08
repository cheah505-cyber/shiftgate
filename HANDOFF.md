---
handoff_version: "2"
status: "PAUSED"
updated_at: "2026-12-08T14:41:58+08:00"
work_unit_id: "SG-010-DOC03-SAFETY-DRAFT"
phase: "0.2.2 released on npm and GitHub; pilot calls posted, waiting for 5 replies"
owner: "none"
session_id: "none"
lease_until: "none"
active_branch: "main"
current_file: "HANDOFF.md"
next_action_file: "HANDOFF.md"
next_action_anchor: "## 2. Next Action & Acceptance"
next_action: "Wait for pilot replies on the GitHub discussion and the dev.to thread, then record each participant's evidence types and label changes"
acceptance: "5 participants return a filled or explicitly deleted instruction-sources record, each observed entry names an evidence type, and reviewer label checks are recorded"
last_verified_at: "2026-12-08T14:41:58+08:00"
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
- 状态：`PAUSED`
- 工作单元：`SG-010-DOC03-SAFETY-DRAFT`
## 1. 最后完成
- 2026-12-04: See §1 Pause Point.
## 2. 精确暂停点
- 2026-12-04: See §1 Pause Point.
## 3. 当前工作现场
- 2026-12-04: See §1 Pause Point and §5 Open Risks.
## 4. 下一动作与验收
- 2026-12-04: See §2 Next Action & Acceptance.
## 5. 未决与风险
- 2026-12-04: See §5 Open Risks.
## 6. 最近验证
- 2026-12-04: See §4 Last Verification.
## 7. 恢复命令
- 2026-12-04: See §3 Recovery Commands.

## 1. Pause Point

- 2026-12-08: `shiftgate@0.2.2` is released. The owner ran `npm publish` from `d635bef` (`PUT 202`, `info ok`, packed `shiftgate@0.2.2`); the registry now serves `latest=0.2.2` with shasum `43f17c962280891eaf557fa63cd5da0cfadfd3a1`, identical to the local build, and `gitHead=d635bef`. Tag `v0.2.2` (annotated) is pushed and [GitHub release v0.2.2](https://github.com/cheah505-cyber/shiftgate/releases/tag/v0.2.2) is published. `0.2.1` remains installable at its pinned version.
- 2026-12-08: Pilot recruitment started. A version-agnostic call was posted to [Discussion #1](https://github.com/cheah505-cyber/shiftgate/discussions/1#discussioncomment-20225781) (comment verified through the GraphQL API: one comment, author `cheah505-cyber`, body matches). It points at `templates/HANDOFF.md` on `main` rather than a published npm version, so it does not depend on 0.2.2 being live. The prepared dev.to reply was posted once the browser came back. The browser failure was not a credentials or pairing problem: Chrome was simply not running (only ZCode's crashpad handler was alive), so the extension had nothing to connect from. Launching `google-chrome-stable` re-established it, and the reply [`3o88g`](https://dev.to/willcheah/comment/3o88g) was published under [3o3op](https://dev.to/willcheah/comment/3o3op) (`POST /comments` → 200; the public API lists it at `2026-12-08T06:38:14Z` and the tree grew from 19 to 20).
- 2026-12-08: `0.2.2` is prepared and pushed as `f4ffde0` but **not published**: version in `package.json` and `lib/config.mjs`, 3 test assertions, 2 `INDEX.md` labels, and the README sample re-captured with the 0.2.2 CLI (byte-identical to the documented block). `node --test` → 89 pass; `npm pack --dry-run` → 21 files, CLI mode 0755. Session temporary directories under `/tmp` (clone, patch, tarballs, fixtures, npm cache) were deleted after the codex-skill rollback list was copied into the untracked `NOTES.local.md`.
- 2026-12-08: AHP retirement is complete. The owner ran `npm deprecate agent-handoff-cli "Moved to shiftgate: https://github.com/cheah505-cyber/shiftgate"`; both published versions (`0.0.0-stage`, `0.1.1`) and the package-level field now carry it, and `latest` still resolves to `0.1.1` (nothing was unpublished or deleted). `cheah505-cyber/agent-handoff-protocol` is archived (`isArchived=true`); its README pointer stays readable and is now accurate. Rollback if ever needed: unarchive the repository and clear the message with `npm deprecate agent-handoff-cli ""`.
- 2026-12-08: All four owner-requested follow-ups were started. (1) The live dev.to article (English only, `0` Chinese characters in its body) now carries an "Update (2026-12-08)" note under the 0.2.0 capture; `PUT /articles/5172883` → 200, the public API reports `edited_at=2026-12-08T06:25:15Z`, and the note renders on the public page while the original captured output stays as recorded. (2) `templates/HANDOFF.md` gained an optional `## 4. Instruction sources` section with `observed` / `inferred` / `unknown` labels and an explicit statement that file existence does not show loading; `README.md`, `docs/LEVEL1-SPEC.md`, and `docs/AI-SAFETY-DESIGN.md` were updated, a test was added, and `check` still does not validate the section. This is unreleased: npm 0.2.1 predates it. (3) Host fixes: `~/Projects/tools/memory-backup.mjs` restored to 0755; `~/.config/git/ignore` recreated and `core.excludesFile` set; the 8 duplicate symlinks in `~/.codex/skills` were removed after recording their targets. Host `doctor` dropped from 10 WARN to 1 WARN (the expected parent file). (4) AHP: `agent-handoff-protocol` README and README.zh-CN.md now carry an archived pointer to Shiftgate (commit `74d07bd`, pushed; the repo's own `check` passed 11 PASS / 0 FAIL on a clean tree). `npm deprecate agent-handoff-cli` could not complete because the account uses `auth-and-writes` 2FA and the CLI needs interactive web auth; the repository is not archived yet so the README claim stays true.
- 2026-12-08: `shiftgate@0.2.1` is released. The owner ran `npm publish` from `947cf64` (`PUT 202`, exit 0); the registry now serves `latest=0.2.1` with shasum `5f2abd03dcebc413bba8221f41bc10cc19d22fd6` and `gitHead` `947cf64`. Tag `v0.2.1` (annotated, `947cf64`) is pushed, and [GitHub release v0.2.1](https://github.com/cheah505-cyber/shiftgate/releases/tag/v0.2.1) is published. `0.2.0` remains installable.
- 2026-12-08: `main` was pushed to `origin/main` (`6d0779b..40085f7`) and [CI run 47998936829](https://github.com/cheah505-cyber/shiftgate/actions/runs/47998936829) on `40085f7` completed with `success`. GitHub login was verified as `cheah505-cyber` (scopes `gist`, `read:org`, `repo`, `workflow`); npm login was verified as `cheah505`, the only owner of `shiftgate`. The npm account's 2FA mode is `auth-and-writes`, so publishing needs an OTP the owner must enter in their own terminal. Nothing has been tagged or published.
- 2026-12-08: Posted the owner-approved reply to [Agentic Affairs' 3o3om](https://dev.to/willcheah/comment/3o3om) as comment [`3o86j`](https://dev.to/willcheah/comment/3o86j) from the owner's signed-in Chrome. Publication is confirmed three ways: `POST /comments` → HTTP 200, the public comment API lists `3o86j` with `parent=3o3om` at `2026-12-08T06:07:56Z`, and its own public page returns HTTP 200 with the text and author. The standalone `3o3om` page did not re-render the new reply after a reload; that is a rendering delay on that page, not moderation, because the API and the reply's own page both serve it. Reply `3o3op` was intentionally left unanswered. Design discussion only, not a completed seed trial.
- 2026-12-08: Takeover checks on `6d0779b`: `node --test` → 88 pass. `check .` → 1 FAIL, 8 PASS, because `bin/shiftgate.mjs` lost its executable bit (index `100755`, disk `0644`) when the whole `~/Projects` tree was rewritten on 2026-12-07 21:00; no other tracked executable in the git repositories under `~/Projects` is affected. The bit was restored to 0755 with owner approval on 2026-12-08; the handoff records were committed as `1797551`. Host `doctor` now reports 10 WARN (8 `duplicate-skill-symlink` under `~/.codex/skills`, 1 `missing-global-gitignore`, 1 expected `SG-DOC-03`); `doctor --no-host` is unchanged at 0 FAIL, 1 WARN.
- 2026-12-08: This machine has no npm or GitHub credentials after the host rebuild (`~/.npmrc` absent, `npm whoami` → ENEEDAUTH, `gh auth status` → not logged in). Registry `latest` is still 0.2.0. No tag or publication has happened, and nothing was pushed.
- 2026-12-08: With owner approval, the v0.2.1 bump is applied and committed locally as `db28cfa` (not pushed): version in `package.json` and `lib/config.mjs`, 3 test assertions, 2 `INDEX.md` labels, and the README sample re-captured with the 0.2.1 CLI on a throwaway fixture (paths replaced; only the banner line changed). It was first verified in a throwaway clone at `/tmp/wt/shiftgate-v021` (volatile); the tarball packed from `main` has the same shasum as the one installed there.
- 2026-12-08: Unread replies from Agentic Affairs, both posted on 2026-12-07 after the last update: [3o3om](https://dev.to/willcheah/comment/3o3om) suggests trying a repository-local intent declaration together with a handoff provenance record; [3o3op](https://dev.to/willcheah/comment/3o3op) acknowledges the report format requested in [3o3hd](https://dev.to/willcheah/comment/3o3hd) with no result yet. zhang jimmy, Reid, and Papan have not replied; Olabamiji's article shows 1 comment in total. The live dev.to article still prints the old "move the file" hint. These are design comments, not completed seed trials.
- 2026-12-07: Replied to [zhang jimmy](https://dev.to/willcheah/comment/3o3gb) about prioritizing the SG-DOC-03 hint fix and the uncommitted status of context fingerprints / optional handoff provenance, and to [Agentic Affairs](https://dev.to/willcheah/comment/3o3ge) about intentional sharing versus observed loading. Both replies were approved by the owner, remained visible after reload, and were independently readable on public comment pages. These are design discussions, not completed seed trials.
- 2026-12-07: [Agentic Affairs suggested](https://dev.to/willcheah/comment/3o3gk) a shared, repository-local declaration of intentional parent instructions. Owner approved a reply distinguishing declared intent from actual agent loading; automated submission did not visibly complete, and the owner resolved it manually. The approved reply was subsequently visible on the public article page. This is design feedback, not an implemented feature or completed seed trial; do not repost.
- 2026-12-07: `agent-browser` connected to the owner's existing signed-in Chrome after the owner enabled remote debugging; an isolated automation browser's Google sign-in had been rejected. No credentials were requested. Remote debugging was enabled for the task; whether the owner later disabled it is UNVERIFIED. Recommend disabling it when not needed. No Chrome DevTools MCP was installed.
- 2026-12-04: Owner chose to prepare an early v0.2.1 patch for the misleading npm v0.2.0 parent-file hint, without waiting for seed trials. Pre-release checks were read-only; no version bump, release tag, or publication has occurred. `npm whoami` returned E401. Owner attempted `npm login` but the email OTP did not arrive; they requested a pause and will return in a new session. Never request passwords, OTPs, login links, or tokens in chat.
- Published npm `latest` was 0.2.0; 0.2.1 was not published at the time of the check. In-memory comparison of the integrity-verified 0.2.0 tarball against this checkout found changes in `README.md`, `package.json`, and `lib/rules/doc03-bubbling.mjs` among the 21 packaged files. npm account access and publish permission remain UNVERIFIED.
- 2026-12-04: v0.2.1 housekeeping was committed and pushed as `7dca2ed` without releasing: `package.json` bin path no longer starts with `./`; CI uses `actions/checkout@v6` and `actions/setup-node@v6`. The [push-triggered GitHub Actions run](https://github.com/cheah505-cyber/shiftgate/actions/runs/47242722030) completed successfully.
- 2026-12-04 Task 1: `SG-DOC-03` no longer asserts that specific agents load an ancestor instruction file. The parent finding now reports file existence, says loading depends on tool, version, and configuration, and states that the scan does not confirm any agent loaded it. The hint asks the user to confirm intentional sharing and actual loading behavior, and explicitly says not to move the file as a generic fix. The dual-entry message was softened to "may create competing instruction sources."
- 2026-12-04 Task 1 files: `lib/rules/doc03-bubbling.mjs`; `test/rules.test.mjs` (2 new tests); `README.md` captured output, caveat, and rule table; `docs/DOCTOR-SPEC.md` detection logic and output examples. Rule ID, code, severity, config keys, and read-only behavior are unchanged.
- 2026-12-04 Task 2: added draft `docs/AI-SAFETY-DESIGN.md` covering trust boundaries, three threat scenarios, a comparison of a handoff safety hint / optional provenance record / optional static scan, and a minimal next step with acceptance criteria. `INDEX.md` updated. This is a draft for discussion, not an approved roadmap, and no feature was implemented.
- 2026-12-04 Review revision: clarified the trust boundary in `docs/AI-SAFETY-DESIGN.md`. Handoff TODOs and commands are unverified context by default and are evaluated against the actual agent's instruction hierarchy and user authorization; appearing in a handoff does not raise their authority; the current user request is not the only valid instruction source; prompt-injection and irreversible-action cautions remain. `observed` entries now require a brief evidence type, reviewers check labels instead of treating them as proof, and participants need not share raw logs, full content, or local paths. Still a draft; no template or feature was implemented.
- `07740b4` (SG-DOC-03 wording and safety draft) was committed and pushed to `main`; post-push `check . --strict` reported 9 PASS, 0 WARN, 0 FAIL.
- 2026-12-04: Four personalized public dev.to invitations were posted and verified on the page: [Papan](https://dev.to/papansarkar101/claude-code-vs-codex-how-i-use-both-on-one-repo-57gh#comment-3njjp), [Olabamiji](https://dev.to/bigboybamo/from-taskmd-to-orca-how-i-streamlined-my-claude-code-and-codex-workflow-b80), [Reid](https://dev.to/willcheah/same-git-commit-different-contexts-why-two-coding-agents-diverge-378j#comment-3njjo), and [Agentic Affairs](https://dev.to/willcheah/same-git-commit-different-contexts-why-two-coding-agents-diverge-378j#comment-3njjn). All include the warning not to move intentionally shared parent files solely because of the npm v0.2.0 hint. The first, third and fourth comment IDs were independently confirmed via the public API; the Olabamiji API check returned HTTP 429, so its article link is used. No trial completion or response was verified as part of posting.
- 2026-12-04: Asked [Aaron](https://dev.to/willcheah/comment/3njk6) and [Hoang](https://dev.to/willcheah/comment/3njk7) public, topic-specific questions about verifying instruction loading in multi-agent handoffs; both comments appeared on their respective pages. These are questions, not trial invitations or completed trials.
- 2026-12-04: Asked [Qingsong](https://dev.to/willcheah/comment/3njl5) and [Sam](https://dev.to/samlai/how-i-split-work-between-claude-code-and-codex-in-real-projects-536l) about instruction loading and handoffs. Qingsong's comment was verified via its own URL. Sam's comment appeared immediately after submission, but disappeared after reload and the page reported zero comments; publication or moderation status is UNVERIFIED. Do not repost without investigating. Neither question is a trial invitation or completed trial.
- 2026-12-04: [Agentic Affairs](https://dev.to/kami_butt_69b922ade8de012/comment/3njlh) said they are willing to run the doctor when a suitable multi-agent repo is available. Replied with the npm command, Node 24 requirement, privacy advice, and parent-file warning caveat; reply was visible on the page. This is a trial intention, not a completed trial.

## 2. Next Action & Acceptance

AHP is retired; `0.2.1` is public and `0.2.2` is prepared but unpublished. No further release is planned without a new approval.

0. Owner: run `npm publish` from `f4ffde0` in a terminal (the `auth-and-writes` OTP is required). Then verify `npm view shiftgate version` and `npx --yes shiftgate@0.2.2 init --dry-run` shows the optional §4 section.
1. Collect pilot answers from [Discussion #1](https://github.com/cheah505-cyber/shiftgate/discussions/1#discussioncomment-20225781) and [3o88g](https://dev.to/willcheah/comment/3o88g); record how long the section took, rows filled, the evidence type per `observed` entry, and label changes. Zero-fill answers count as results.
2. Collect pilot answers; record how long the section took, rows filled, the evidence type per `observed` entry, and label changes. Zero-fill answers count as results.
3. Unchanged: continue collecting seed-trial outcomes from the Discussion, Reddit, and article comments, recording zero findings, failed runs, and per-finding labels.
4. Outside this repository: the Omarchy installer may recreate the removed `~/.codex/skills` symlinks on upgrade; recheck `doctor` after system updates.

Acceptance: npm serves `0.2.2` with the new template, and the pilot records 5 participants with evidence types and reviewer label checks; no release beyond `0.2.2` happens without separate owner approval.

## 3. Recovery Commands

```bash
node --test
node bin/shiftgate.mjs check .
node bin/shiftgate.mjs doctor --no-host
git status -sb
```

In shells spawned by the ZCode AppImage, mise shims fail with `ZCode.AppImage is not a valid shim`; prefix `node` and `npm` with `env -u APPIMAGE`, or call the Node 24 binary directly.

## 4. Last Verification

- 2026-12-08 `0.2.2` release (Node 24.23.0): registry `latest=0.2.2`, `dist.shasum=43f17c962280891eaf557fa63cd5da0cfadfd3a1` (matches `npm pack` from `d635bef`), `gitHead=d635bef`; in a temporary directory with an empty npm cache, `npx --yes --package shiftgate@0.2.2 -- shiftgate --version` → `shiftgate 0.2.2`, and `init <dir> --dry-run` printed `## 4. Instruction sources (optional)` with all three labels while writing nothing; the published tarball's `package/templates/HANDOFF.md` contains the section; `npx --package shiftgate@0.2.1 -- shiftgate --version` → `shiftgate 0.2.1`. `gh release view v0.2.2` → published, not draft, not prerelease.
- 2026-12-08 `0.2.2` preparation (Node 24.23.0): `node bin/shiftgate.mjs --version` → `shiftgate 0.2.2`; the README code block is byte-identical to a fresh captured run on a throwaway fixture; `node --test` → 89 pass, 0 fail; `npm pack --dry-run` → 21 files with the CLI at mode 0755. Not verified: publishing, CI on `f4ffde0`, and `npx` from the registry.
- 2026-12-08 AHP retirement (Node 24.23.0): `npm view agent-handoff-cli deprecated` → `"Moved to shiftgate: https://github.com/cheah505-cyber/shiftgate"`; the registry JSON shows both `0.0.0-stage` and `0.1.1` carrying it; `gh repo view` → `isArchived=true`; the archived README still returns the pointer text. Not verified: installing `agent-handoff-cli` after deprecation (only the metadata was read).
- 2026-12-08 after the four follow-ups (Node 24.23.0): `node --test` → 89 pass (one new template test); `check . --strict` → 0 FAIL, 0 WARN, 9 PASS; a fresh `init` into a temporary directory then `check` → 0 FAIL, 0 WARN, 7 PASS, 2 SKIP; host `doctor` → 0 FAIL, 1 WARN, 5 PASS, 0 SKIP (was 10 WARN); global gitignore probe in a throwaway repository → `git status` empty and `git check-ignore` resolving `.serena/`, `.claude/worktrees/`, `*.local.md` to `~/.config/git/ignore`. AHP clone: `npm test` → 28 pass, `ahp check` → 0 FAIL, 1 WARN (shallow-clone skip), 11 PASS after the commit. Not verified: `npm deprecate` (blocked on 2FA) and the archive action.
- 2026-12-08 after release (Node 24.23.0): `npm view shiftgate dist-tags` → `{"latest":"0.2.1"}`; `npm view shiftgate@0.2.1` → shasum `5f2abd03dcebc413bba8221f41bc10cc19d22fd6`, `gitHead` `947cf644c99503aa9199c62e35586a12b5dc71d5`; in a temporary directory with an empty npm cache, `npx --yes --package shiftgate@0.2.1 -- shiftgate --version` → `shiftgate 0.2.1` and `doctor --no-host` → `0 FAIL, 0 WARN, 3 PASS, 3 SKIP (exit 0)`; the installed copy's `bin/shiftgate.mjs` is mode 0755; `npx --package shiftgate@0.2.0 -- shiftgate --version` → `shiftgate 0.2.0`. `gh release view v0.2.1` → published, not draft, not prerelease. The CI workflow does not run on tag pushes, so the tag itself has no separate run; `947cf64` passed CI before the tag.
- 2026-12-08 after the push of `40085f7` (clean tree, Node 24.23.0): [CI run 47998936829](https://github.com/cheah505-cyber/shiftgate/actions/runs/47998936829) → `success` (job `test`); `git status -sb` → `main...origin/main` with no divergence; `npm whoami` → `cheah505`; `npm owner ls shiftgate` → `cheah505 <cheah505@gmail.com>`; `npm profile get` → `tfa.mode=auth-and-writes`. Publishing, tagging, and the npm `npx` check remain UNVERIFIED because none has run.
- 2026-12-08 on `main` at `db28cfa` (clean tree, Node 24.23.0): `node --test` → 88 pass, 0 fail; `check . --strict` → 0 FAIL, 0 WARN, 9 PASS (exit 0); `doctor --no-host --strict` → 0 FAIL, 1 WARN, 2 PASS, 3 SKIP (exit 1, the expected parent file on this machine); `./bin/shiftgate.mjs --version` → `shiftgate 0.2.1`. Before the bump commit the same tree reported `check .` → 1 FAIL (bump files uncommitted), and the tarball packed from `main` had shasum `5f2abd03dcebc413bba8221f41bc10cc19d22fd6`, identical to the clone's. At that point CI had not yet run on `1797551` or `db28cfa` and the v2 handoff check failed only because `main` was ahead of upstream; both were resolved by the later push in the first bullet above.
- 2026-12-08 on the main checkout at `6d0779b` (dirty: `HANDOFF.md`, `bin/shiftgate.mjs` mode), Node 24.23.0: `node --test` → 88 pass, 0 fail, 0 skipped; `check .` → 1 FAIL, 0 WARN, 8 PASS (exit 1), `GIT_STATE` naming `bin/shiftgate.mjs`; `doctor --no-host` → 0 FAIL, 1 WARN, 2 PASS, 3 SKIP (exit 0); host `doctor` → 0 FAIL, 10 WARN, 3 PASS (exit 0); `./bin/shiftgate.mjs --version` → permission denied (exit 126) before the bit was restored, then `shiftgate 0.2.0` after, with `check .` → 0 FAIL, 1 WARN, 8 PASS (exit 0); `git fsck` → no errors; `git ls-remote origin` → `main` at `6d0779b`; GitHub Actions on `6d0779b` → success.
- 2026-12-08 in the throwaway clone with the v0.2.1 bump: `node --test` → 88 pass; after a local scratch commit there, `check --strict` → 0 FAIL, 0 WARN, 9 PASS and `doctor --no-host --strict` → 0 FAIL, 0 WARN, 3 PASS, 3 SKIP; `npm pack --dry-run` → 21 files with the CLI at mode 0755; installing `shiftgate-0.2.1.tgz` into a temporary project → `shiftgate 0.2.1`. CI, `npx` from the registry, and macOS/Windows remain UNVERIFIED for the bump.
- 2026-12-04 pre-release read-only check: `node --test` → 88 pass, 0 fail, 0 skipped; `node bin/shiftgate.mjs check . --strict` on clean `49771eb` → 9 PASS, 0 WARN, 0 FAIL; [GitHub Actions](https://github.com/cheah505-cyber/shiftgate/actions/runs/47243728750) on that commit → success. `npm pack --dry-run --ignore-scripts --json` listed 21 files including the CLI. `npm whoami` → E401; owner could not receive email OTP.
- 2026-12-04: For the housekeeping changes, `node --test` → 88 pass, 0 fail, 0 skipped; `node bin/shiftgate.mjs --version` → `shiftgate 0.2.0`; `npm pack --dry-run --ignore-scripts --json` listed `bin/shiftgate.mjs` among 21 files. During ACTIVE work, `node bin/shiftgate.mjs check . --strict` → 8 PASS, 1 WARN, 0 FAIL (exit 1), due to uncommitted `HANDOFF.md`. GitHub Actions and an installed package were not tested for this change.
- 2026-12-04: `git diff --check` → **PASS** after the review edits.
- 2026-12-04: `node --test` → **88 pass, 0 fail, 0 skipped**. Only documentation changed in this review; no new code tests were needed.
- 2026-12-04: while the handoff was `ACTIVE`, `node bin/shiftgate.mjs check .` → **0 FAIL, 1 WARN, 8 PASS, 0 SKIP (exit 0)**; the WARN was the uncommitted `HANDOFF.md`.
- 2026-12-04: after `pause`, `node bin/shiftgate.mjs check .` → **1 FAIL, 0 WARN, 8 PASS, 0 SKIP (exit 1)**. `GIT_STATE` fails because the `PAUSED` handoff has a dirty tree. The message lists only the first three files (`INDEX.md`, `README.md`, `docs/DOCTOR-SPEC.md`); the full dirty set also includes `HANDOFF.md`, `lib/rules/doc03-bubbling.mjs`, `test/rules.test.mjs`, and untracked `docs/AI-SAFETY-DESIGN.md`.
- 2026-12-04: `node bin/shiftgate.mjs check . --strict` → same **1 FAIL, 8 PASS (exit 1)** for the same uncommitted files.
- 2026-12-04: `python3 ../tools/check_handoff.py --offline --allow-dirty` → **PASS** for the updated handoff schema; this is a pre-commit check, not a remote closed loop.
- 2026-12-04: `node bin/shiftgate.mjs doctor --no-host` → **0 FAIL, 1 WARN, 2 PASS, 3 SKIP (exit 0)**; `doctor --no-host --strict` → **exit 1** because of the expected `SG-DOC-03` parent file `/home/will/Projects/AGENTS.md`.
- 2026-12-04: `node bin/shiftgate.mjs doctor` → **0 FAIL, 1 WARN, 5 PASS, 0 SKIP (exit 0)**; `doctor --strict` → **exit 1** for the same expected parent finding.
- No runtime dependencies were added. Native macOS and Windows runs remain `UNVERIFIED`.

## 5. Open Risks

- `0.2.2` is released, so the published template now matches `main`; the open risk is recruitment, not code.
- The AHP repository is archived and its npm package deprecated; the only remaining AHP-like surface is the historical tag history, which is intentionally left in place.
- Removing the `~/.codex/skills` symlinks assumes Codex reads `~/.agents/skills`; targets are recorded in this session's report, and the Omarchy installer may recreate them on upgrade.
- Publishing needs an OTP because the npm account uses `auth-and-writes` 2FA; it must be entered by the owner in their own terminal and never shared in chat.
- The parent `SG-DOC-03` warning in this checkout is expected because `/home/will/Projects/AGENTS.md` exists; it is not caused by this change.
- `check . --strict` passes on the committed tree; `doctor --no-host --strict` exits 1 on this machine only because of the expected parent finding, and CI does not hit it.
- The AI safety document is a draft. It has not been approved, implemented, or validated with users.
- Existing open risks remain: AHP retirement approval, Reddit/browser verification limits, and deferred `SG-DOC-01` / `02` / `04` heuristics.
