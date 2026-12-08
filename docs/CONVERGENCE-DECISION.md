# Phase 2 — Brand & Protocol Convergence Decision

> **Decision date**: `2026-12-02`
> **Status**: `APPROVED` (user chose Option A)
> **Scope**: External brand, protocol tiers, and the fate of AHP and the private legacy kits

---

## 1. Decision (one paragraph)

**Shiftgate is the single public project and npm package.** It absorbs the portable handoff protocol as its Level 1 (`init` + minimal `HANDOFF.md` + `check` + `coldread`). AHP (`agent-handoff-protocol` / `agent-handoff-cli`) is retired **after** Shiftgate Level 1 ships publicly. The private managed-memory kit stays a **private** personal multi-project governance repo with no public release. The private decision-notes kit stays a **private** personal decision-notes directory and is **not** merged into any CLI.

## 2. Inventory Verified on `2026-12-02`

| Project | GitHub | npm | Verdict |
|---|---|---|---|
| **Shiftgate** | no remote yet | `shiftgate` → `404` (free) | **Public flagship** |
| **AHP** | `agent-handoff-protocol`, PUBLIC, 1 star / 0 forks / 0 issues | `agent-handoff-cli@0.1.1` published, not deprecated | **Retire after Shiftgate L1 ships** |
| **Private managed-memory kit** | private multi-project governance repo | none (private package) | **Keep private** |
| **Private decision-notes kit** | private personal decision-notes repo | none | **Keep private, do not merge** |

## 3. Protocol Tiers After Convergence (3 → 2)

| Tier | Used by | Contract | Check command |
|---|---|---|---|
| **Managed handoff (Shiftgate)** | Code and engineering repos | Shiftgate L0 `doctor` + L1 `HANDOFF.md`; frozen Handoff v2 repos keep their existing contract while the current freeze holds | `shiftgate doctor`, `shiftgate check` |
| **Static doc directory** | Knowledge bases and personal decision notes | Entry `AGENTS.md` + index only; no handoff file | None beyond repo commit |

The third pattern (a per-directory bespoke `check.sh` + summary template) is folded into the static tier: those directories keep their files but stop presenting themselves as a separate protocol.

## 4. Retirement Sequence for AHP (ordered, reversible)

1. **Now → Shiftgate L1 public release**: AHP stays live and unchanged. No archive, no deprecation.
2. **After Shiftgate L1 is on npm and GitHub**: mark `agent-handoff-protocol` as archived with a pointer README to Shiftgate; run `npm deprecate agent-handoff-cli "Moved to shiftgate"`.
3. **Never**: delete the repo or unpublish the npm package (breaks anyone who already installed it; stars/history are sunk cost at 1 star).

Rollback for any step before step 2 is "do nothing".

## 5. What Does Not Change

- **Frozen Handoff v2 / `kit 0.2.2` surface** (26 required keys, status enum, CLI commands, exit codes) is untouched while the current freeze holds. Existing managed repos keep their current checks.
- **No parent-workspace edits** are made by this decision; the parent workspace `INDEX.md` is updated only when AHP is actually retired or during parent workspace flattening.
- **Naming and public defaults** stay English (`HANDOFF.md`, `SUMMARY.md`); personal non-English filenames remain a local config option.

## 6. Risks

| Risk | Mitigation |
|---|---|
| Retiring AHP before Shiftgate L1 exists leaves no public handoff tool | Step 2 is strictly gated on the Shiftgate L1 public release |
| Two public repos compete for the same keyword ("agent handoff") during the overlap | Overlap is short and AHP's traction is 1 star; do not publish new AHP marketing |
| Level 1 inherits AHP's 26-field onboarding cliff | L1 public default is the 5–6 field `HANDOFF.md`; strict fields live behind config |
| AHP has 3 uncommitted local files (`AGENTS.md`, `PROJECT.md`, `templates/AGENTS.md`) | Left untouched; owner decides when AHP is retired |

## 7. AHP gate parity (decided 2026-12-08)

AHP specified 12 gates. After retirement, each one is either carried, deliberately
dropped, or deferred to Level 2. Recorded here so the question is not re-opened from
memory.

| AHP gate | Shiftgate outcome |
|---|---|
| `HANDOFF_SCHEMA`, `VERIFY_COMMAND`, `INDEX_MAP`, `SECRETS`, `GIT_STATE` | Carried as `FRONTMATTER_FIELDS`, `VERIFY_COMMAND`, `INDEX_LINKS`, `SECRETS`, `GIT_STATE` |
| `CORE_FILES` (includes `PROJECT.md`) | Carried as `HANDOFF_PRESENT` for a three-file contract. `PROJECT.md` is dropped: a fourth file raises onboarding cost and duplicates what `INDEX.md` and `HANDOFF.md` already hold |
| `HANDOFF_BODY` (8 sections) | Carried as `BODY_SECTIONS` with 3 required sections plus optional ones. Eight sections is a workspace convention, not a public default |
| `HANDOFF_TIME` | Carried as `TIMESTAMPS`, extended in `0.2.3` with `last_verified_at <= updated_at` and a stale-`ACTIVE` warning |
| `HANDOFF_FRESH` | Folded into `TIMESTAMPS`: an `ACTIVE` handoff older than 30 days warns; `PAUSED` is expected to age |
| `PROJECT_SYNC` | Dropped with `PROJECT.md`: derived-status blocks only exist to serve that file |
| `MEMORY_LINKS` | Dropped: Shiftgate is explicitly not a memory store, so a `memory/` index is out of scope |
| `LEASE` (leases, state machine, `MONITOR`) | Deferred to Level 2. Trigger: a seed-trial report of two agents editing one repository at once, or three teams asking for CI enforcement |

Rationale: Level 1 is for a stranger in three minutes, so the contract stays at six fields
and three sections. Anything that only makes sense for a self-managed workspace stays
private, and concurrency control waits for evidence that it is needed.
