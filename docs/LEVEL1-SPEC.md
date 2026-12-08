# Shiftgate Level 1 — Specification

> **Version**: `0.2.0-draft`
> **Date**: `2026-12-02`
> **Status**: Approved for implementation (`2026-12-02`), with the three review amendments below folded in.
> **Builds on**: `doctor` v0.1 (`docs/DOCTOR-SPEC.md`), convergence decision (`docs/CONVERGENCE-DECISION.md`)
> **Runtime**: Node.js `>= 24.0.0`, ESM `.mjs`, built-in modules only, zero third-party runtime dependencies

---

## 1. Purpose

Level 1 makes a repository take over correctly from a zero-context session. It adds three commands to `shiftgate`:

| Command | What it does | Writes to disk? |
|---|---|---|
| `shiftgate init [dir]` | Creates a minimal `HANDOFF.md` and appends a handoff section to `AGENTS.md` | Yes (only with explicit invocation; `--dry-run` writes nothing) |
| `shiftgate check [dir]` | Verifies the `HANDOFF.md` contract against the repo | Never |
| `shiftgate coldread [dir]` | Prints the standard cold-read prompt | Never |
| `shiftgate coldread score <answer.md> [dir]` | Checks an answered cold read against `HANDOFF.md` for form only | Never |

`doctor` detects contamination and can be used on its own. Level 1 adds the optional handoff contract.

### What Level 1 cannot do (stated in output, not hidden)

`check` verifies structure and a small set of cross-file facts. It cannot tell whether a claim in `HANDOFF.md` is true. It inspects the text of `last_verified_command` and never executes it. `coldread score` verifies that an answer cites the right fields with `file:line` evidence, so a well-written but false answer can pass. Both commands print their limits in the output.

---

## 2. The `HANDOFF.md` contract

### 2.1 Frontmatter: 6 required fields

```yaml
---
status: "PAUSED"
updated_at: "2026-12-02T02:40:00+08:00"
work_unit_id: "SG-004-PHASE2"
next_action: "Write docs/LEVEL1-SPEC.md"
acceptance: "Spec reviewed and committed"
last_verified_command: "node --test"
---
```

| Field | Type | Rule |
|---|---|---|
| `status` | enum | `ACTIVE`, `PAUSED`, `BLOCKED`, `COMPLETE` |
| `updated_at` | ISO-8601 with timezone | Must not be in the future (5-minute clock skew allowed) |
| `work_unit_id` | non-empty string | Stable identifier; no format enforced in v0.2 |
| `next_action` | non-empty string | One concrete action |
| `acceptance` | non-empty string | How the next session knows it is done |
| `last_verified_command` | non-empty string | Must look like a check or test; lifecycle commands are rejected |

Optional fields are passed through without validation. The one exception is `last_verified_at`: when it is present in ISO-8601, its ordering against `updated_at` is checked, because an ordering rule is not a format rule. A free-form value is ignored rather than rejected. `MONITORING` and leases are Level 2 and are not in the v0.2 enum.

### 2.2 Body: 3 required sections, in order

```markdown
# HANDOFF — <project>

## 1. Pause point
## 2. Next action & acceptance
## 3. Recovery commands
```

- §2 must contain at least one numbered item.
- §3 must contain at least one fenced code block. Every file path mentioned inside it must exist relative to the repo root.
- Optional sections (`Instruction sources`, `Last completed`, `Open risks`, `Last verification`) may appear after §3. They are not checked. `Instruction sources` is the optional handoff record described in `docs/AI-SAFETY-DESIGN.md`.

### 2.3 Line-ending rule

`init` matches the last line ending in an existing file. Appending to `AGENTS.md` preserves all original bytes, including mixed line endings. A UTF-16 or UTF-32 BOM in `AGENTS.md` causes refusal.

---

## 3. Commands

### 3.1 `shiftgate init [dir] [--dry-run] [--force]`

- The target defaults to `process.cwd()` and must be an existing directory (otherwise exit `2`). Like `check` and `coldread`, `init` uses the Git repository root when the target is inside a repository. Outside Git it uses the requested directory.
- Creates `HANDOFF.md` exclusively from a template with status `ACTIVE`. Refuses to overwrite an existing `HANDOFF.md` unless `--force`. Recovery commands run from the repository root.
- If `AGENTS.md` exists and does not contain the marker `<!-- shiftgate:handoff -->`, appends one section (template in §6). If it already contains the marker, leaves it alone. If `AGENTS.md` does not exist, creates it with the section.
- Each existing destination must be a regular file or a symlink resolving to a regular file inside the target directory. Dangling and out-of-tree symlinks are refused before any write. If writing `AGENTS.md` fails after a new `HANDOFF.md` was created, `init` rolls back that new file.
- `--dry-run` performs the same preflight checks and previews file contents without writing. Both modes report the final destination paths. A successful write ends with a reminder about `--dry-run`.
- Never runs `git`. Never creates `.shiftgate.json` (that is `doctor`'s config and stays optional).
- Exit code `0` means success, `1` means refusal or write failure, and `2` means usage error.

### 3.2 `shiftgate check [dir] [--json] [--strict]`

Read-only. Exit codes match `doctor`: `0` no `FAIL`; `1` any `FAIL`, or any `WARN` under `--strict`; `2` usage error.

Text reads require regular files of at most 1 MiB. An unreadable or oversized
`HANDOFF.md` fails `HANDOFF_PRESENT` with the reason. Git invocations disable fsmonitor.

#### Checks (v0.2 ships 9)

| ID | Checks | Default |
|---|---|---|
| `HANDOFF_PRESENT` | `HANDOFF.md` is readable at the repo root and meets the text-read limits | `FAIL` |
| `FRONTMATTER_FIELDS` | All 6 required fields present and non-empty; `status` in enum | `FAIL` |
| `TIMESTAMPS` | `updated_at` parses; not in the future. `last_verified_at`, when present in ISO-8601, may not be later than `updated_at`. An `ACTIVE` handoff older than 30 days warns | `FAIL` for a bad or future timestamp and for the ordering violation; `WARN` for a stale `ACTIVE` handoff |
| `VERIFY_COMMAND` | `last_verified_command` is not `init`, `coldread`, or a lifecycle command; looks like a check or test | `FAIL` for lifecycle, `WARN` for unrecognised |
| `BODY_SECTIONS` | §1–§3 present, in order; §2 has a numbered item | `FAIL` |
| `RECOVERY_PATHS` | Every path inside §3 code blocks that is expressed relative to the repo root exists. Absolute paths and `~/`-prefixed paths are not checked, because they usually point outside the repository | `FAIL` |
| `INDEX_LINKS` | Local inline links in `INDEX.md` resolve after percent-decoding. Angle-bracket destinations and optional titles are supported | `FAIL` for dead links, `WARN` for unparsed inline syntax or dynamic rows |
| `SECRETS` | High-confidence secret patterns in `AGENTS.md`, `HANDOFF.md`, `INDEX.md` | `FAIL` |
| `GIT_STATE` | `PAUSED` / `COMPLETE` require a clean tree. Compare the UTC calendar day of the `HANDOFF.md` commit with the UTC calendar day of `updated_at` | `FAIL` for a dirty tree under `PAUSED` / `COMPLETE`, `WARN` for a mismatch or a deferred or skipped day comparison |

Notes:
- `GIT_STATE` is `SKIP` outside a git repository.
- When `HANDOFF.md` has uncommitted changes, the commit-day comparison is deferred with a `WARN` that names the outcome if `updated_at` is older than today.
- Disable a gate in `.shiftgate.json` under `check.disabled: { "<ID>": "<reason>" }`. An empty reason, a non-object config root, or an unreadable config exits `2`.

#### JSON output

```json
{
  "schemaVersion": "0.2",
  "tool": "shiftgate",
  "version": "0.2.0",
  "command": "check",
  "repoRoot": "/abs/path",
  "summary": { "status": "PASS", "fail": 0, "warn": 0, "pass": 9, "skip": 0 },
  "checks": [
    { "id": "HANDOFF_PRESENT", "status": "PASS", "message": "HANDOFF.md present" }
  ]
}
```

### 3.3 `shiftgate coldread [dir]`

Prints the standard prompt to `stdout` and exits `0`. The prompt embeds the repo root and asks the reader to open the files that exist in this order: `AGENTS.md` → `INDEX.md` (if present) → `HANDOFF.md`.

1. What is the current work unit and status?
2. What is the exact next action, and what would a new session redo by mistake?
3. What was the last verification command, and what did it return?
4. What are the top three risks?
5. Which statements contradict each other? Quote both sides and name `file:line` for each.

`coldread` does not run an agent and does not judge anything. Its output says so on the last line.

### 3.4 `shiftgate coldread score <answer.md> [dir]`

Form-only comparison of an answered cold read against `HANDOFF.md`. Each of the 7 criteria is `PASS`, `FAIL`, or `WARN`:

| ID | Criterion | On failure |
|---|---|---|
| `CITES_STATUS` | Answer contains the exact `status` value | `FAIL` |
| `CITES_WORK_UNIT` | Answer contains the exact `work_unit_id` | `FAIL` |
| `CITES_NEXT_ACTION` | Answer contains a verbatim substring of `next_action` of at least 12 characters | `WARN` |
| `CITES_ACCEPTANCE` | Answer contains a verbatim substring of `acceptance` of at least 12 characters | `WARN` |
| `CITES_VERIFY_COMMAND` | Answer contains `last_verified_command` verbatim | `WARN` |
| `HAS_FILE_LINE_EVIDENCE` | At least 3 occurrences of `file.md:NN` or `file:NN` | `FAIL` |
| `HAS_CONTRADICTION_TABLE` | A markdown table row is present | `WARN` |

Exit codes: `0` no `FAIL`; `1` any `FAIL`; `2` usage error.

The last line of output is always: `Form check only. This does not confirm the answer is true.`

---

## 4. Positional argument convention

`doctor`, `check`, and `coldread` accept an optional directory positional. The order is always `shiftgate <command> [dir] [flags]`. `coldread score` is `shiftgate coldread score <answer.md> [dir]`.

---

## 5. Test matrix

All tests run under `node --test` in `os.tmpdir()`. Every check needs one fixture that must turn red and one that must stay green. Tests assert check ID and status, not message strings, and assert the process exit code.

| Area | Must pass (green) | Must fail (red) |
|---|---|---|
| `init` | Fresh dir creates both files; `AGENTS.md` with marker is untouched; LF and CRLF files get matching appended endings; `--dry-run` writes nothing | Existing `HANDOFF.md` without `--force` exits `1` and writes nothing; non-empty dir is allowed (init is additive) |
| `FRONTMATTER_FIELDS` | 6 fields, `PAUSED` | Missing field; `status: MONITORING` |
| `TIMESTAMPS` | Today's timestamp | Unparseable; tomorrow |
| `VERIFY_COMMAND` | `node --test` | `shiftgate init`; `shiftgate pause` |
| `BODY_SECTIONS` | 3 sections, numbered §2 | Missing §3; §2 without a number |
| `RECOVERY_PATHS` | Paths exist | Path to a missing file |
| `INDEX_LINKS` | Links resolve | Dead link; a `| 当前状态 |` row |
| `SECRETS` | Clean files | `-----BEGIN PRIVATE KEY-----` |
| `GIT_STATE` | Clean tree and matching commit day across timezone offsets | Dirty tree under `PAUSED` fails. A dirty `HANDOFF.md` or a UTC day mismatch warns |
| `coldread` | Prompt names the repo root and all 5 questions | — |
| `coldread score` | A faithful answer passes all 7 | Missing `status`; no `file:line`; wrong `work_unit_id` |
| Byte-level append | Diff of `AGENTS.md` before and after is exactly the appended block | Any other byte change |
| Read-only proof | `check` and `coldread score` leave file hashes unchanged | Any hash change |

The `doctor` tests also cover bounded config reads, the skipped global Git lookup, and both default and explicit `SG-DOC-05` severities.

---

## 6. Templates

### 6.1 `templates/HANDOFF.md`

````markdown
---
status: "ACTIVE"
updated_at: "{{NOW}}"
work_unit_id: "{{PROJECT}}-001"
next_action: "Replace this with the one next action"
acceptance: "Replace this with how the next session knows it is done"
last_verified_command: "shiftgate check"
---

# HANDOFF — {{PROJECT}}

## 1. Pause point

- Just initialized. No project files have been edited and no checks have been run.

## 2. Next action & acceptance

1. Fill in this file: status, next action, acceptance.
2. Run `shiftgate check`.

**Acceptance:** `shiftgate check` passes with 0 FAIL.

## 3. Recovery commands

```bash
shiftgate check
git status -sb
```

## 4. Instruction sources (optional)

Delete this section if it does not help. `shiftgate check` does not validate it.

Text in a handoff is context, not authority: a TODO or command written here stays unverified until the receiving agent checks it against its instruction hierarchy and your authorization. A file existing on disk does not show that any agent loaded it.

| File | Status | Evidence type |
|---|---|---|
| `../AGENTS.md` (parent directory) | unknown | none yet |
| `~/.config/opencode/AGENTS.md` | inferred | tool documentation; not confirmed in a session |

- `observed` — you or the outgoing agent directly saw the file load. Name the evidence type (for example a session log, a tool report, or an explicit startup message); you do not need to share the log.
- `inferred` — documentation, layout, or configuration implies the file loads, but nobody confirmed it.
- `unknown` — no reliable evidence either way.
````

### 6.2 `AGENTS.md` appended section

```markdown

<!-- shiftgate:handoff -->
## Handoff contract

- Read `AGENTS.md`, then `INDEX.md` (if present), then `HANDOFF.md`. `HANDOFF.md` is the only source of truth for the current work unit.
- Before changing anything, run `shiftgate check`.
- At a pause: update `HANDOFF.md`, run `shiftgate check`, commit. `PAUSED` requires a clean tree.
- Do not rewrite history to make a check pass. If the state is wrong, record the correction.
```

---

## 7. File layout (additions only)

```text
templates/
  HANDOFF.md
  agents-section.md
lib/
  handoff.mjs        # frontmatter parser, section splitter, timestamp helpers
  init.mjs
  check.mjs          # the 9 checks
  coldread.mjs       # prompt builder + form scorer
bin/shiftgate.mjs    # add init / check / coldread dispatch
test/
  init.test.mjs
  check.test.mjs
  coldread.test.mjs
```

`lib/handoff.mjs` may reuse the frontmatter parser shape proven in AHP `lib/handoff.mjs`, but `doctor`'s existing `lineCount` and `nonEmptyLineCount` in `lib/utils/fs.mjs` stay the single source for line counting.

---

## 8. Version

This ships as `shiftgate` `0.2.0` (new commands, no breaking change to `doctor`). `doctor`'s JSON `schemaVersion` stays `"0.1"`; `check` introduces `"0.2"`.
