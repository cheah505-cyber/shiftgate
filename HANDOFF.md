---
status: PAUSED
updated_at: 2026-12-02T22:22:36+08:00
work_unit_id: SG-009-V020-RELEASED
phase: Shiftgate v0.2.0 published on GitHub and npm; ready for post-release cleanup and seed trials
owner: none
session_id: none
lease_until: none
active_branch: main
current_file: HANDOFF.md
next_action: Run 5–10 external developer seed trials of npx shiftgate doctor and collect feedback for v0.2.1
acceptance: At least half of the 5–10 seed trials find one real contamination issue on first run, and false-positive rules are triaged for v0.2.1
last_verified_at: 2026-12-02T22:00:12+08:00
last_verified_command: node --test && node bin/shiftgate.mjs check . --strict && npx --yes shiftgate --version
---

# Shiftgate — Handoff

## 1. Pause Point

- Shiftgate **v0.2.0** is live on both GitHub (`https://github.com/cheah505-cyber/shiftgate`, single-commit `main` `e65c9b3`, tag `v0.2.0`) and npm (`https://www.npmjs.com/package/shiftgate`, `shiftgate@0.2.0` under `latest`).
- `AGENTS.md` read order includes optional untracked `NOTES.local.md` as item 4.
- GitHub Actions CI passed on both `main` (run `46889885728`) and `v0.2.0` (run `46889886495`).
- Cold-cache `npx --yes shiftgate` was verified end-to-end in a clean temporary directory outside the workspace (`--version`, `doctor`, `init`, `check`, `coldread`).
- The post-release handoff has been reviewed locally. The next product milestone is the first round of seed trials.

## 2. Next Action & Acceptance

1. Run 5–10 external developer seed trials with developers who use at least two coding agents, collecting per-finding labels (`real` / `expected exception` / `unclear`).
2. Confirm AHP retirement with the project owner before archiving `agent-handoff-protocol` and deprecating `agent-handoff-cli` on npm. The AHP main checkout is clean, and the previously reported edits could not be verified.
3. Scope `v0.2.1` from seed-trial feedback plus two small housekeeping items: strip leading `./` from `package.json` `bin.shiftgate`, and bump CI actions (`actions/checkout`, `actions/setup-node`) off the Node 20 deprecation warning.

Acceptance: at least half of the seed trials discover one real hidden contamination issue on the first `doctor` run, and the noisiest default rule (if any) is identified before shipping `v0.2.1`.

## 3. Recovery Commands

```bash
node --test
node bin/shiftgate.mjs check .
npx --yes shiftgate --version
git status -sb
```

## 4. Last Verification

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

- In this checkout, `doctor --strict` reports the expected `SG-DOC-03` warning because the parent directory has its own `AGENTS.md`. Verify doctor rules from a worktree or clone outside such a directory.
- Native macOS and Windows runs are `UNVERIFIED`.
- `npm` 12 prints a benign normalization warning for `"./bin/shiftgate.mjs"` during publish (`bin.shiftgate` is preserved as `"bin/shiftgate.mjs"` in registry metadata); clean it up in `v0.2.1`.
- Deferred until after seed trials: the Node engine floor, the `SG-DOC-01` / `02` / `04` heuristics, `.gitignore`-aware scans, and stricter `coldread score` evidence.
