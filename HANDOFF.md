---
handoff_version: "2"
status: "PAUSED"
updated_at: "2026-12-04T07:33:58+08:00"
work_unit_id: "SG-010-DOC03-SAFETY-DRAFT"
phase: "SG-DOC-03 hint corrected; AI safety draft revised for authority boundary and provenance acceptance"
owner: "none"
session_id: "none"
lease_until: "none"
active_branch: "main"
current_file: "docs/AI-SAFETY-DESIGN.md"
next_action_file: "HANDOFF.md"
next_action_anchor: "## 2. Next Action & Acceptance"
next_action: "Review the revised AI safety draft with the owner, then decide whether to pilot the optional observed/inferred/unknown handoff record"
acceptance: "Draft reviewed; no static-injection or agent-control claim; if piloted, observed entries name an evidence type and reviewers do not treat labels as proof"
last_verified_at: "2026-12-04T07:33:40+08:00"
last_verified_command: "node --test"
started_at: "none"
touched_paths: "none"
blocked_by: "none"
running_processes: "none"
external_responsibilities: "none"
work_started_from: "3a527ccd8baf7bdd4c7a5197e31b86d9cf5fa11b"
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

- 2026-12-04 Task 1: `SG-DOC-03` no longer asserts that specific agents load an ancestor instruction file. The parent finding now reports file existence, says loading depends on tool, version, and configuration, and states that the scan does not confirm any agent loaded it. The hint asks the user to confirm intentional sharing and actual loading behavior, and explicitly says not to move the file as a generic fix. The dual-entry message was softened to "may create competing instruction sources."
- 2026-12-04 Task 1 files: `lib/rules/doc03-bubbling.mjs`; `test/rules.test.mjs` (2 new tests); `README.md` captured output, caveat, and rule table; `docs/DOCTOR-SPEC.md` detection logic and output examples. Rule ID, code, severity, config keys, and read-only behavior are unchanged.
- 2026-12-04 Task 2: added draft `docs/AI-SAFETY-DESIGN.md` covering trust boundaries, three threat scenarios, a comparison of a handoff safety hint / optional provenance record / optional static scan, and a minimal next step with acceptance criteria. `INDEX.md` updated. This is a draft for discussion, not an approved roadmap, and no feature was implemented.
- 2026-12-04 Review revision: clarified the trust boundary in `docs/AI-SAFETY-DESIGN.md`. Handoff TODOs and commands are unverified context by default and are evaluated against the actual agent's instruction hierarchy and user authorization; appearing in a handoff does not raise their authority; the current user request is not the only valid instruction source; prompt-injection and irreversible-action cautions remain. `observed` entries now require a brief evidence type, reviewers check labels instead of treating them as proof, and participants need not share raw logs, full content, or local paths. Still a draft; no template or feature was implemented.
- Tree is uncommitted on `main` at `3a527cc`. Nothing was committed, pushed, published, or sent to an external service.

## 2. Next Action & Acceptance

1. Review the revised `docs/AI-SAFETY-DESIGN.md` with the project owner. Decide whether to pilot the optional handoff record; check whether the `observed` evidence-type requirement is practical and keep `observed`, `inferred`, and `unknown` explicit.
2. If approved, add the optional section to `templates/HANDOFF.md` and related docs, then validate with 5 seed-trial users. Do not add a static injection scanner in the next iteration.
3. Continue seed-trial collection from the existing Discussion, Reddit, and article comments; record zero findings, failed runs, and per-finding labels.
4. Confirm AHP retirement with the owner before archiving `agent-handoff-protocol` or deprecating `agent-handoff-cli`.
5. Scope `v0.2.1` from feedback plus the `package.json` `bin.shiftgate` leading `./` cleanup and the CI actions version bump.

Acceptance: the safety draft is reviewed and makes no detection or containment claim; if the record is piloted, each `observed` entry names an evidence type and reviewers do not treat a label as proof.

## 3. Recovery Commands

```bash
node --test
node bin/shiftgate.mjs check .
node bin/shiftgate.mjs doctor --no-host
git status -sb
```

## 4. Last Verification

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

- The parent `SG-DOC-03` warning in this checkout is expected because `/home/will/Projects/AGENTS.md` exists; it is not caused by this change.
- `check --strict` will keep failing while the task files are uncommitted. This is expected and must not be reported as a clean closed loop.
- The AI safety document is a draft. It has not been approved, implemented, or validated with users.
- Existing open risks remain: AHP retirement approval, Reddit/browser verification limits, and deferred `SG-DOC-01` / `02` / `04` heuristics.
