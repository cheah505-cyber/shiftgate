# Shiftgate — Architecture Design, Naming & Commercial Strategy

> **Date**: `2026-12-01`
> **Chinese Name**: 多 Agent 交接与隔离治理系统
> **English Brand**: `Shiftgate` (`Shiftgate for AI Agents`)
> **One-liner**: *Shiftgate keeps AI coding agents from leaking context between your projects — and lets any agent pick up exactly where the last one stopped.*

---

## 1. Core Positioning & Why We Drop "Memory"

### 1.1 The Core Contradiction
Users working across long projects, multiple repositories, and multiple AI runtimes want two inherently opposing properties:
1. **Zero-friction continuity**: any agent/model entering a fresh session picks up immediately like a veteran teammate.
2. **Zero cross-project contamination**: switching projects completely zeroes out prior project personas, rules, skills, memory hints, and runtime habits.

Research and field evidence show that "remembering more automatically" makes contamination worse (Context Rot, Experience-Following self-degradation, 2026 cross-task interference). Therefore:
- **Shiftgate is NOT a "memory brain" or vector DB.** (The "AI Memory" keyword is a crowded VC red ocean—Mem0, Zep, Letta—where users expect embeddings/graphs, not deterministic repo governance.)
- **Shiftgate IS a vendor-neutral continuity & isolation gate** ("ESLint / pre-commit for multi-agent repos"): deterministic disk contracts + cross-runtime hygiene + code-layer pollution defense.

### 1.2 Name Selection (Verified 2026-12-01)
- `shiftgate`: **FREE on npm (404)** and **no conflicting repo on GitHub**. Short, CLI-friendly (`npx shiftgate doctor`, `shiftgate check`), semantically captures both halves (**shift** = handoff/shift change, **gate** = isolation & verification gate).
- Eliminated due to existing collision: `agentward` (multiple repos + arXiv paper + `agentward.ai`), `agent-airlock` (npm + Devpost), `relaygate` (`AgentWorkforce/relaygate`), `lockgate` (`werf/lockgate`), `claude-bulkhead`, `agentlint`, `agentgate`, `agentdock`, `baton-ai`.

---

## 2. Four Problem Domains Addressed (1a / 1b / 1c / 1d)

- **1a — Long projects, cross-project, cross-session, long-session zero-context takeover**:
  - Truth lives in Git-tracked repo files, never chat transcripts or black-box auto-memory.
  - Hard session-reset triggers fight **in-session context rot**: task switch / 2 consecutive failed fixes / context >60% / finished verifiable unit → write `HANDOFF.md` → start a fresh zero-context session (do not rely on `/compact`).
  - Strict cold-read context budgets (`AGENTS.md` ≤ 150–200 lines, `HANDOFF.md` ≤ 150 lines, opening read ≤ 15–20KB) so weaker/cost-effective models also achieve high takeover fidelity.
- **1b — Cross-project context & memory contamination**:
  - Neutralize all three non-repo leakage channels: L0 global instructions, global skills duplication/leakage, parent-directory instruction bubbling, and black-box auto-memory / MCP state stores.
- **1c — Structural gap left by mainstream harnesses**:
  - Vendors optimize only their own harness; they will not build neutral cross-vendor governance for teams running Claude Code + Codex + Gemini CLI + OpenCode + Cursor + Copilot side by side.
  - Harnesses actively disagree on instruction traversal (Claude Code/OpenCode/Gemini bubble past git root; Codex stops at git root; Codex memories are machine-global).
- **1d — Multi-runtime code-layer pollution defense (4 layers)**:
  1. **Layer 1 — Runtime & toolchain hard lock**: `packageManager`, `.npmrc` (`engine-strict=true`), `.node-version`, plus **recursive** static scans blocking `bun.lock*`, multi-lockfile dirs, and non-allowlisted `Bun.*` / `from "bun:` / `#!/usr/bin/env bun` / `Deno.*` in source code.
  2. **Layer 2 — Global Git ignore for agent metadata**: user-level `~/.config/git/ignore` (`core.excludesFile`) ignores `.claude/worktrees/`, `.serena/`, `*.local.md`, and client caches so agents never dirty `git status` or fight over repo `.gitignore`.
  3. **Layer 3 — Physical concurrency isolation**: leases are soft locks only; true parallel work enforces **1 active agent = 1 `git worktree` (separate branch)**, merging via PR; sequential cross-agent handoff enforces `pause → clean tree check → next agent start`.
  4. **Layer 4 — Untrusted repo & formatting drift defense**: enforce harness Folder Trust / sandboxes on third-party repos (blocking untrusted skills/MCP/hooks and MINJA-style memory poisoning), plus `.editorconfig` + single formatter config to prevent cross-agent reformat wars.

---

## 3. Six Real-World Contamination Vectors (Seed Spec for `shiftgate doctor` v0.1)

Derived directly from host audit on `2026-12-01` (these become the first 6 zero-config diagnostic rules):

| Rule ID (draft) | Contamination Vector | Real-World Failure Observed |
|---|---|---|
| `SG-DOC-01` | **L0 semantic/domain leakage** | Global instruction files contain domain/business personas (e.g. a domain-specific persona in `~/.<client>/AGENTS.md`) that bypass literal directory-name greps and anchor unrelated repos |
| `SG-DOC-02` | **Global skill duplication & repo-skill leakage** | Symlinks between `~/.agents/skills/` and client-specific `~/.<client>/skills/` register identical skills twice (doubling startup token tax), and repo-specific skills (e.g. RTK/Rust skills) sit globally polluting unrelated projects |
| `SG-DOC-03` | **Parent-directory instruction bubbling mismatch** | Placing `AGENTS.md` / `CLAUDE.md` in a shared parent workspace directory causes Claude Code, OpenCode, and Gemini CLI to concatenate parent instructions into child repos while Codex stops at child git root — producing split behavior for the same repo |
| `SG-DOC-04` | **Black-box auto-memory & MCP store boundary gaps** | Machine-global auto-memory (e.g. Codex `memories_v2` enabled), populated global MCP memory folders (e.g. `~/.serena/memories/global`), or shared un-scoped MCP JSONL stores silently carry cross-project state |
| `SG-DOC-05` | **Code-layer runtime pollution (recursive)** | `bun.lock`/`bun.lockb`, multiple lockfiles in the same directory, or `Bun.*`/`bun:`/`#!/usr/bin/env bun`/`Deno.*` leaking into non-allowlisted project source trees |
| `SG-DOC-06` | **Context-rot bloat in handoff / summary files** | Handoff or project summary files exceeding safe cold-read budgets (e.g. >500 lines or >25KB; observed 192KB summary file in production repo) without archive rotation |

---

## 4. Product Funnel & Open-Core Commercialization Strategy

### 4.1 Progressive Adoption Funnel (Avoid the "26-Field Onboarding Cliff")
Do NOT expose heavy 26-field strict handoff schemas on minute one to external developers:
- **Level 0 (30-second "aha" hook, zero repo changes)**: `npx shiftgate doctor` — scans host + current repo read-only and immediately surfaces real hidden contamination (`SG-DOC-01`..`06`). High virality on HN/X/Reddit.
- **Level 1 (3-minute adoption)**: Minimal `HANDOFF.md` (5–6 core fields) + `shiftgate check` for fast zero-context continuity across agents.
- **Level 2 (Strict / Team / CI mode)**: Leases, state machine (`ACTIVE`/`PAUSED`/`BLOCKED`/`COMPLETE`/`MONITORING`), clean-tree & upstream verification, PR CI gates.

### 4.2 Open-Core Monetization Model (Recommended Path: Option A → A+C Hybrid)
- **Free & Open Source (MIT)**: Protocol spec + local Node 24 zero-dep CLI (`doctor`, `init`, `check`, `coldread`). Purpose: adoption, developer trust, standard-setting, PLG entry into engineering teams.
- **Paid Layer (Only build after PMF trigger)**:
  - Target buyer: **5–50 engineer AI-native teams** using multiple coding agents concurrently.
  - Paid product: **Shiftgate GitHub App / Team Gate** ($19–$49/seat or per-repo tiers) — PR auto-blocking for multi-runtime code pollution, verified handoff evidence checks on PRs, multi-repo `AGENTS.md`/skills drift dashboard, audit logs, enterprise compliance rule packs.
  - Early cashflow option (parallel): Pro rule packs + team onboarding/audit consulting.
- **PMF Trigger Before Building Billing/SaaS**: ≥500–1,000 organic GitHub stars **OR** ≥3 engineering teams explicitly asking for multi-repo GitHub Actions / org-wide rollout.

### 4.3 Three Commercial Pitfalls to Avoid
1. **Brand fragmentation**: Stop promoting multiple handoff/memory kits and `Shiftgate` simultaneously; converge to **one external brand** at the brand-convergence decision point.
2. **Self-use rigidity baked into defaults**: External defaults must be **English filenames** with configurable path mapping (so personal non-English filenames remain a local config option, not the public default).
3. **Breaking governance discipline while building a governance tool**: Respect the active freeze on the existing Handoff v2 / `kit 0.2.2` stable surface; build Shiftgate cleanly without silently mutating frozen contracts.

---

## 5. Trade-off Matrix

| Choice | Explicit Cost | Implicit Cost | Payoff |
|---|---|---|---|
| Drop "Memory" branding; lead with `doctor` + handoff gate | Re-frame existing README/pitch | Forego hype traffic on "AI Memory" keyword | Escape VC red ocean; own vendor-neutral multi-agent hygiene niche |
| Zero-dep Node 24 core CLI | Write small parsers/scanners manually | Slightly slower feature velocity than pulling heavy deps | Zero install friction, immune to dependency bloat/supply-chain noise |
| Progressive L0 → L1 → L2 tiers | Maintain tier config profiles | Public L1 default is looser than personal strict governance | 10× higher external onboarding conversion while keeping strict mode available |
| Open-Core (delay SaaS until PMF trigger) | No instant day-1 subscription revenue | Must validate demand through open-source traction first | Zero premature infrastructure burn; solo-maintainable |
