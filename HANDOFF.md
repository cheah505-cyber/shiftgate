---
status: PAUSED
updated_at: 2026-12-02T19:34:29+08:00
work_unit_id: SG-008-PRELAUNCH-P0
phase: Level 0 + Level 1 v0.2.0 prelaunch fixes complete on main
owner: none
session_id: none
lease_until: none
active_branch: main
current_file: README.md
next_action: Publish Shiftgate v0.2.0 on GitHub and npm, then run 5–10 external developer seed trials
acceptance: Public v0.2.0 release is live with a green CI run, and at least half of the seed trials discover one real contamination issue on the first doctor run
last_verified_at: 2026-12-02T19:34:29+08:00
last_verified_command: node --test && node bin/shiftgate.mjs check . --strict && node bin/shiftgate.mjs doctor . --no-host --strict
---

# Shiftgate — Handoff

## 1. Pause Point

- Shiftgate v0.2.0 is complete on `main` with zero third-party runtime dependencies: Level 0 `doctor` (6 rules) and Level 1 `init`, `check` (9 gates), `coldread`, and `coldread score`.
- The public package set is in place: MIT `LICENSE`, npm metadata, an English `README.md`, and a CI workflow at `.github/workflows/ci.yml`.
- Prelaunch review fixes are merged:
  - `init` resolves to the Git root like `check` and `coldread`, and refuses dangling or out-of-tree symlinks, UTF-16/32 entry files, and non-regular destinations before writing.
  - A fresh repo passes `init` then `check` with 0 FAIL.
  - `GIT_STATE` compares UTC days and warns on a mismatch. `INDEX_LINKS` decodes percent-encoded and angle-bracket links.
  - Text reads accept regular files of at most 1 MiB. `check` disables fsmonitor.
  - `SG-DOC-05` defaults to `WARN`; this repository sets it to `FAIL`.
- Public docs and the public history are redacted. The GitHub repository is not created and the npm package is not published.

## 2. Next Action & Acceptance

1. Publish v0.2.0: push only `main` to the public GitHub repository, confirm CI passes, then publish to npm and verify `npx shiftgate doctor` from a clean directory.
2. Run 5–10 external developer seed trials with developers who use at least two coding agents.
3. Retire AHP (`agent-handoff-protocol` / `agent-handoff-cli`) only after the Shiftgate v0.2.0 release is live.

Acceptance: the release is public with a green CI run, and at least half of the seed trials discover one real hidden contamination issue on the first `doctor` run.

## 3. Recovery Commands

```bash
node --test
node bin/shiftgate.mjs check . --strict
node bin/shiftgate.mjs doctor . --no-host --strict
git status -sb
```

## 4. Last Verification

- `node --test` → **86 PASS, 0 FAIL, 0 SKIP**.
- `node bin/shiftgate.mjs check . --strict` → **9 PASS, 0 WARN, 0 FAIL (exit 0)**.
- From a clone outside the workspace: `node bin/shiftgate.mjs doctor . --no-host --strict` → **3 PASS, 3 SKIP, 0 WARN, 0 FAIL (exit 0)**, and `node bin/shiftgate.mjs doctor . --strict` → **6 PASS, 0 WARN (exit 0)**.
- Fresh Git repo quickstart: `init` then `check` gives **0 FAIL, 1 WARN** before the first commit and **0 FAIL** after it.

## 5. Open Risks

- In this checkout, `doctor --strict` reports the expected `SG-DOC-03` warning because the parent directory has its own `AGENTS.md`. Verify doctor rules from a worktree or clone outside such a directory.
- Native macOS and Windows runs and an npm cold-cache install are unverified.
- Deferred until after seed trials: the Node engine floor, the `SG-DOC-01` / `02` / `04` heuristics, `.gitignore`-aware scans, and stricter `coldread score` evidence.
