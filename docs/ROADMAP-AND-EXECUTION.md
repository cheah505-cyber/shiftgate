# Shiftgate — Execution Roadmap & Recommended Order

> **Created**: `2026-12-01`
> **Guiding Rule**: **"Three Don'ts, Three Firsts"** — respect the active protocol freeze on the existing Handoff v2 / `kit 0.2.2` stable surface; fix real host contamination first (turning the owner's machine into the reference testbed for `shiftgate doctor`), then build `doctor` v0.1, then converge brands and validate externally.
> **Public-Release Hygiene Note**: Phase 0 and items marked `[Host-Local]` apply to the owner's personal workstation and global agent configs. Before making this repository public, move or redact personal workstation paths and project names out of public docs.

---

## Non-Negotiable Guardrails ("Three Don'ts")

1. **Do NOT mutate frozen Handoff v2 / `kit 0.2.2` stable surface** (filenames, 26 required keys, status enum, CLI commands, exit codes) before the freeze ends.
2. **Do NOT rush parent workspace flattening** before host P0 hygiene is clean and relative-path impact (workspace bootstrap scripts, offline checks, child repos) is mapped.
3. **Do NOT build cloud SaaS / billing / vector memory DB** before `shiftgate doctor` passes external seed validation.

---

## Recommended Execution Order (Prioritized)

### Phase 0 — Tonight (P0): Stop Active Host Contamination & Clean Workspace Boundary
*Why first*: Eliminates real contamination already hitting every session today, touches zero frozen protocol surfaces, and validates the exact failure signatures `shiftgate doctor` will detect.

| # | Action | Scope | Acceptance Criteria |
|---|---|---|---|
| **0.1** | `[Host-Local]` **Purify L0 global instructions**: move a domain-specific persona out of the global instruction file into that domain repo's own `AGENTS.md`; add an explicit rule that black-box auto-memory/session caches are unverified hints and discarded on conflict with repo files | `~/.<client>/AGENTS.md`, `<domain-repo>/AGENTS.md` | Manual audit confirms the global instruction files contain zero project/domain-specific terms |
| **0.2** | `[Host-Local]` **Deduplicate & scope global skills**: remove duplicate `firecrawl-*` symlinks in the client skills directory (keep `~/.agents/skills/` as the single source); move repo-specific RTK/Rust skills (`rtk-tdd`, `rtk-triage`, `tdd-rust`, `security-guardian`, `pr-review`, etc.) out of the global skills directory | `~/.<client>/skills/`, `~/.agents/skills/` | Fresh session startup skill list shows each `firecrawl-*` skill **once**, and unrelated repos load zero RTK skills |
| **0.3** | `[Host-Local]` **Clean stale tool copies & ignore `/shiftgate/` in the parent workspace**: confirm no unique diff, delete deprecated handoff helper scripts from the legacy managed repo; add `/shiftgate/` to the parent workspace `.gitignore` (if keeping the parent repo during transition) | `legacy managed repo tools/`, parent workspace `.gitignore` | Parent workspace offline hygiene check reports **0 FAIL, 0 WARN** |
| **0.4** | `[Host-Local]` **Audit black-box memory & MCP state stores**: verify Codex `memories` stays off, the global Serena memory folder stays empty, and confirm `context-mode` is treated strictly as a local cache (not source of truth) | `~/.codex/`, `~/.serena/`, `~/.<client>/` | Written audit checklist passed with zero unguarded global memory writers |
| **0.5** | **Configure user-global Git ignore (1d Layer 2)**: create `~/.config/git/ignore` and run `git config --global core.excludesFile ~/.config/git/ignore` covering `.claude/worktrees/`, `.serena/`, `*.local.md`, local agent caches | `~/.config/git/ignore` | Creating a dummy `.serena/cache/probe` inside any git repo leaves `git status` completely clean without editing repo `.gitignore` |

---

### Phase 1 — This Week (P1): Build `shiftgate doctor` v0.1 + 1d Code-Layer Defense + Summary Diet
*Why second*: Turns tonight's manual fixes into a repeatable, vendor-neutral CLI tool (`shiftgate`) while eliminating the biggest remaining context-rot hazard on disk.

| # | Action | Scope | Acceptance Criteria |
|---|---|---|---|
| **1.1** | **Write `shiftgate doctor` v0.1 specification & create initial git commit**: finalize rule IDs `SG-DOC-01` through `SG-DOC-06` (inputs, detection logic, severity `WARN`/`FAIL`, false-positive allowlist, exit codes, JSON + terminal output format) | `shiftgate/docs/DOCTOR-SPEC.md` | Spec reviewed and committed as initial `main` commit in `shiftgate`; `git status` clean |
| **1.2** | **Implement `shiftgate doctor` v0.1 CLI (Node 24 stdlib, zero runtime deps)**: read-only scanner covering host L0/skills/memory-config checks + recursive repo code-layer checks (`bun.lock*`, multi-lockfile dirs, `Bun.*`/`bun:`/`#!/usr/bin/env bun`/`Deno.*`, bloated summary/handoff files, parent-dir `AGENTS.md` bubbling detection) | `shiftgate/bin/shiftgate.mjs`, `shiftgate/lib/`, `shiftgate/test/` | `node --test` passes 100% on synthetic fixtures (true positives + zero false positives); running `node bin/shiftgate.mjs doctor` on local repos accurately flags real issues with 0 crashes |
| **1.3** | `[Host-Local]` **Compress an oversized project summary file (192KB → ≤500 lines)**: keep the latest 10 entries verbatim, archive older entries by quarter with preserved source paths & key conclusions | `legacy managed repo summary file` | Main file ≤500 lines / ≤25KB; fresh zero-context session (tested in a **different** runtime, e.g. OpenCode or Claude Code) accurately states current status, next action, and verification command within 1 minute |
| **1.4** | **Adopt worktree discipline for parallel multi-agent edits (1d Layer 3)** & `.editorconfig` baseline (Layer 4) | `shiftgate` + active dev repos | Documented 1-line worktree workflow verified in practice with zero overlapping working-tree edits |

---

### Phase 2 (P2): Brand & Protocol Convergence
*Why now*: converge external branding before public launch and external validation.

| # | Action | Acceptance Criteria |
|---|---|---|
| **2.1** | **Converge external branding to ONE public project (`Shiftgate`)**: decide formally how existing `AHP` and the private managed-memory kit map into Shiftgate (recommended: `Shiftgate` is the single public repo/npm package absorbing the portable handoff protocol as Level 1/2; the private kit stays a private personal multi-project governance repo) | Written decision recorded; no two public repos competing for the same mindshare |
| **2.2** | **Prune protocol count from 3 to ≤2 tiers**: retire redundant micro-variants so switching projects imposes minimal cognitive overhead | Updated protocol table with ≤2 active patterns (managed handoff repo vs static doc dir) |

---

### Phase 3 (P2/P3): Structural Isolation & External PMF Test
*Why now*: honors the existing 30-day protocol freeze.

| # | Action | Acceptance Criteria |
|---|---|---|
| **3.1** | `[Host-Local]` **Flatten the parent workspace**: move the control-plane repo to a sibling dir, remove `.git` and `AGENTS.md` from the parent workspace root, update workspace bootstrap scripts and tool paths | All child repos sit as true peers; `shiftgate doctor` reports **0** parent-directory `AGENTS.md` bubbling warnings across Claude Code, OpenCode, Gemini CLI, and Codex |
| **3.2** | `[Host-Local]` **Adjudicate pending memory-observation gates** (L0 check + runtime artifact check) using 30 days of real signal | Explicit written verdict (promote to `FAIL` or close) recorded in the governance repo |
| **3.3** | **Add Shiftgate Level 1 (`init` + minimal 6-field `HANDOFF.md` + `check` + `coldread`)** with English defaults and configurable filename mapping | Stranger can run `npx shiftgate doctor` (30s) and `init → check → coldread` (3 min) without reading long docs |
| **3.4** | **Run 5–10 external developer seed trials** (developers actively using ≥2 coding agents) | **PMF gate**: ≥50% discover at least one real hidden contamination issue on first `doctor` run and keep it locally or in CI |

---

### Phase 4 — Post-Traction Commercialization (Trigger-Gated Only)
*Trigger*: **≥500–1,000 organic GitHub stars OR ≥3 engineering teams explicitly requesting org/CI rollout**.

1. Ship **Shiftgate Level 2 (GitHub Action + GitHub App MVP)**: PR gate blocking multi-runtime pollution, verifying handoff evidence on PRs, and reporting cross-repo `AGENTS.md`/skills drift.
2. Validate pricing with first 5 paying pilot teams (seat or per-repo tier) + optional enterprise rule packs/onboarding support.
3. Evaluate hosted control plane / approval workflow **only** if paying teams explicitly pull for it.
