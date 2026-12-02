# Shiftgate

Vendor-neutral isolation check-up and lightweight handoff gate for repositories worked on by multiple coding agents — Claude Code, Codex, Gemini CLI, OpenCode, Cursor, Copilot, and ZCode.

Shiftgate is **not** a vector memory store. It audits the structure around your agents: leaked global instructions, duplicated or repo-scoped skills, parent-directory instruction bubbling, black-box memory writers, mixed runtimes, and bloated handoff files. It also checks that a fresh session can recover from disk alone.

You can use `doctor` on its own. The Level 1 handoff contract is optional.

## What a run looks like

Claude Code, OpenCode, and Gemini CLI read instruction files in the directories above your repository; Codex stops at the Git root. One shared `AGENTS.md` in a workspace folder therefore changes how some agents behave in every child repo while others ignore it. `shiftgate doctor` names the file:

```text
shiftgate doctor v0.2.0
Target: /path/to/repo (repo root: /path/to/repo)

[PASS] SG-DOC-01  L0 global instructions
[PASS] SG-DOC-02  Global skills hygiene
[WARN] SG-DOC-03  Parent-directory bubbling & entry conflicts (1 finding)
       - [WARN] parent-instruction-bubbling: /path/to/AGENTS.md
         Hint: Move parent workspace control files to a sibling directory so child repos have no ancestor AGENTS.md/CLAUDE.md.
[PASS] SG-DOC-04  Black-box global memory & Layer-2 gitignore
[PASS] SG-DOC-05  Code-layer runtime boundaries
[PASS] SG-DOC-06  Handoff & summary context budgets

Summary: 0 FAIL, 1 WARN, 5 PASS, 0 SKIP (exit 0)
```

This is captured output with the paths replaced. After removing the parent file, the same run reported `0 FAIL, 0 WARN, 6 PASS`.

## Level 0 — 30-second read-only check

`doctor` itself writes no files and changes no configuration. On first use, `npx`
downloads the package into the npm cache. By default, `doctor` reads agent
configuration in your home directory and audits the current repository. Use
`--no-host` to run only repository checks.

```sh
npx shiftgate doctor
```

From a local checkout:

```sh
node bin/shiftgate.mjs doctor
```

### Rules

| ID | Checks |
|---|---|
| `SG-DOC-01` | L0 global instruction contamination and source-of-truth hygiene |
| `SG-DOC-02` | Global skill duplication, broken symlinks, and repo-skill leakage |
| `SG-DOC-03` | Parent-directory instruction bubbling and dual-entry conflicts |
| `SG-DOC-04` | Black-box global memory writers and the global gitignore baseline |
| `SG-DOC-05` | Recursive code-layer runtime pollution (mixed lockfiles, `Bun.*`, `Deno.*`) |
| `SG-DOC-06` | Context-rot bloat in entry, handoff, and summary files |

`SG-DOC-05` defaults to `WARN`. Set `rules.SG-DOC-05.severity` to `"FAIL"` in
`.shiftgate.json` to block on its findings, or use `--strict` to block on any warning.

### Options

| Flag | Effect |
|---|---|
| `--json` | Emit one JSON document instead of terminal text |
| `--no-host` | Skip host-scoped rules (`SG-DOC-01`, `02`, `04`) — intended for CI |
| `--no-repo` | Skip repo-scoped rules (`SG-DOC-03`, `05`, `06`) |
| `--strict` | Treat any `WARN` as blocking |
| `--rule <id>` | Run only the named rule (repeatable) |
| `--config <path>` | Use an explicit `.shiftgate.json` |

### Exit codes

| Code | Meaning |
|---|---|
| `0` | No `FAIL` (and no `WARN` under `--strict`) |
| `1` | At least one `FAIL` (or a `WARN` under `--strict`) |
| `2` | Usage error: bad flag, missing target, invalid config, or unknown rule |

## Level 1 — 3-minute handoff contract

`init` writes a minimal `HANDOFF.md` and appends a handoff section to `AGENTS.md`.
Inside Git, it resolves the requested directory to the repository root. Preview first:

```sh
npx shiftgate init --dry-run
npx shiftgate init
```

Verify the contract (read-only, 9 gates):

```sh
npx shiftgate check
```

In a fresh Git repo, expect **0 FAIL / 1 WARN** after `init` while `HANDOFF.md` is
uncommitted. After the first commit, expect **0 FAIL**.

| Gate | Checks |
|---|---|
| `HANDOFF_PRESENT` | `HANDOFF.md` is a readable regular file of at most 1 MiB at the repo root |
| `FRONTMATTER_FIELDS` | All 6 required fields present and non-empty; `status` in enum |
| `TIMESTAMPS` | `updated_at` parses and is not in the future |
| `VERIFY_COMMAND` | `last_verified_command` looks like a check or test, not a lifecycle command |
| `BODY_SECTIONS` | Sections 1–3 present in order; section 2 has a numbered item |
| `RECOVERY_PATHS` | Relative paths inside section 3 code blocks exist |
| `INDEX_LINKS` | Local markdown links in `INDEX.md` resolve; no dynamic-state rows |
| `SECRETS` | High-confidence secret patterns in `AGENTS.md`, `HANDOFF.md`, `INDEX.md` |
| `GIT_STATE` | A paused or complete handoff requires a clean tree. A mismatch between the commit and `updated_at` calendar days in UTC warns |

Generate a cold-read prompt and score an answer for form:

```sh
npx shiftgate coldread
npx shiftgate coldread score answer.md
```

## Honest limits

- `doctor` and `check` are strictly read-only. They verify structure and a small set of cross-file facts; they do **not** verify whether a claim in `HANDOFF.md` is true.
- `check` only inspects the text of `last_verified_command` and never executes it.
- `coldread score` is form-only. It checks that an answer cites the right fields with `file:line` evidence, so a well-written but false answer can pass.
- Both `check` and `coldread score` print this limit in their output.

## Requirements

- Node.js `>= 24.0.0`
- Zero third-party runtime dependencies

## License

MIT — see [LICENSE](./LICENSE).
