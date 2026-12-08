# Shiftgate

The same Git repository and commit can give different coding agents different context: they may discover different instruction files or load different user-level configuration.

Shiftgate is a vendor-neutral CLI that checks for signs of these differences and other workspace hygiene issues, including parent-directory instructions, global configuration, and mixed runtimes. It also offers an optional file-based handoff for switching agents or sessions.

Use `doctor` on its own for a read-only check; the handoff workflow is optional. Shiftgate is not a vector memory store and does not control your agents.

## What a run looks like

Coding agents differ in how they discover instruction files above a repository. The filenames and lookup boundaries depend on the tool, version, and configuration. A parent-directory instruction file may therefore affect some agents or sessions but not others.

In this captured run, `shiftgate doctor` identified an `AGENTS.md` above the repository root:

```text
shiftgate doctor v0.2.4
Target: /path/to/repo (repo root: /path/to/repo)

[PASS] SG-DOC-01  L0 global instructions
[PASS] SG-DOC-02  Global skills hygiene
[WARN] SG-DOC-03  Parent-directory bubbling & entry conflicts (1 finding)
       - [WARN] parent-instruction-bubbling: /path/to/AGENTS.md
         Hint: Confirm whether this parent file is intentionally shared with every child repository, then verify whether each agent actually loads it. Do not move it as a generic fix; only relocate or scope it when the sharing is unintended.
[PASS] SG-DOC-04  Black-box global memory & Layer-2 gitignore
[PASS] SG-DOC-05  Code-layer runtime boundaries
[PASS] SG-DOC-06  Handoff & summary context budgets

Summary: 0 FAIL, 1 WARN, 5 PASS, 0 SKIP (exit 0)
```

Paths in this captured output have been replaced. After the parent file was moved away, the warning cleared (`0 FAIL, 0 WARN, 6 PASS`). That only shows the scan checks for file existence; it does not prove any agent had loaded the file. A parent instruction file may be an intentional shared rule, so confirm the intent and each agent's actual loading behavior before changing the layout.

## Level 0 — 30-second read-only check

Requires **Node.js 24 or newer**. `doctor` itself writes no files and changes no
configuration. On first use, `npx` may download the package into the npm cache.
By default, `doctor` reads agent
configuration in your home directory and audits the current repository. Use
`--no-host` to run only repository checks.

```sh
npx shiftgate doctor
```

Used at least two coding agents in the same repository? Help shape the next
release by sharing a redacted first-run result in our
[seed trial discussion](https://github.com/cheah505-cyber/shiftgate/discussions/1).
Zero findings and failed runs are useful feedback too.

From a local checkout:

```sh
node bin/shiftgate.mjs doctor
```

### Rules

| ID | Checks |
|---|---|
| `SG-DOC-01` | L0 global instruction contamination and source-of-truth hygiene |
| `SG-DOC-02` | Global skill duplication, broken symlinks, and repo-skill leakage |
| `SG-DOC-03` | Parent-directory instruction file detection and dual-entry conflicts |
| `SG-DOC-04` | Black-box global memory writers and the global gitignore baseline |
| `SG-DOC-05` | Recursive code-layer runtime pollution (mixed lockfiles, `Bun.*`, `Deno.*`) |
| `SG-DOC-06` | Context-rot bloat in entry, handoff, and summary files |

`SG-DOC-05` defaults to `WARN`. Set `rules.SG-DOC-05.severity` to `"FAIL"` in
`.shiftgate.json` to block on its findings, or use `--strict` to block on any warning.

`SG-DOC-05` asks whether a repository calls a runtime its policy does not allow. The
default policy is `["node"]`, but a repository that ships `bun.lock`, `bun.lockb`, or
`deno.lock` is treated as declaring that runtime, so its own lockfile and API calls are
not reported. Write `allowedRuntimes` in `.shiftgate.json` to decide instead — an
explicit list is never extended. A repository with no JavaScript/TypeScript toolchain,
or sources under a `vendor/` / `third_party/` directory, is not scanned for foreign
runtime APIs at all.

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
| `TIMESTAMPS` | `updated_at` parses and is not in the future; `last_verified_at` (when ISO-8601) may not be later than `updated_at`; an `ACTIVE` handoff older than 30 days warns |
| `VERIFY_COMMAND` | `last_verified_command` looks like a check or test, not a lifecycle command |
| `BODY_SECTIONS` | Sections 1–3 present in order; section 2 has a numbered item |
| `RECOVERY_PATHS` | Relative paths inside section 3 code blocks exist |
| `INDEX_LINKS` | Local markdown links in `INDEX.md` resolve; no dynamic-state rows |
| `SECRETS` | High-confidence secret patterns in `AGENTS.md`, `HANDOFF.md`, `INDEX.md` |
| `GIT_STATE` | A paused or complete handoff requires a clean tree. A mismatch between the commit and `updated_at` calendar days in UTC warns |

`init` also writes an optional `## 4. Instruction sources` section into `HANDOFF.md`: a small table recording whether each instruction file was `observed`, `inferred`, or `unknown`, with an evidence type for anything marked `observed`. It records what someone actually saw; a file existing on disk does not show that an agent loaded it. `check` does not validate this section, and you can delete it.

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
