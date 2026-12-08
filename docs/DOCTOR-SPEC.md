# Shiftgate `doctor` v0.1 — Specification

> **Version**: `0.1.0`
> **Date**: `2026-12-02`
> **Status**: Approved for Phase 1.2 implementation
> **Runtime**: Node.js `>= 24.0.0` (ESM `.mjs`, built-in modules only, **zero third-party runtime dependencies**)

---

## 1. Purpose & Non-Negotiable Guarantees

`shiftgate doctor` is a **strictly read-only** diagnostic CLI that audits both the developer's host environment and a target repository for cross-project contamination, harness instruction divergence, black-box memory hazards, code-layer runtime pollution, and handoff/summary context rot.

1. **Read-only**: `shiftgate doctor` MUST NEVER create, edit, move, or delete files on the host or inside the target repository.
2. **Zero-config by default**: Running `shiftgate doctor` in any directory without `.shiftgate.json` MUST work cleanly with sensible defaults.
3. **Deterministic**: All v0.1 rules (`SG-DOC-01`..`SG-DOC-06`) are pure filesystem/text checks—zero LLM calls, zero network calls.
4. **Testable via dependency injection**: Every rule receives an explicit context object (`homeDir`, `targetDir`, `repoRoot`, `config`, `gitExcludesFile`) rather than hardcoding `os.homedir()` or `process.cwd()`.

---

## 2. CLI Interface & Exit Codes

### 2.1 Usage

```text
shiftgate doctor [targetDir] [options]
shiftgate --help | -h
shiftgate --version | -v
```

### 2.2 Arguments & Flags

Parsed via `node:util` `parseArgs` (`strict: true`; unknown flags exit `2`):

| Flag / Arg | Type | Default | Behavior |
|---|---|---|---|
| `targetDir` | positional | `process.cwd()` | Directory to audit; resolved with `path.resolve()`. Must exist and be a directory (else exit `2`). |
| `--json` | boolean | `false` | Emit a single valid JSON document to `stdout` (no banners, no ANSI color). |
| `--no-host` | boolean | `false` | Skip host-scoped rules (`SG-DOC-01`, `SG-DOC-02`, `SG-DOC-04`) and the global Git config lookup. Intended for CI. |
| `--no-repo` | boolean | `false` | Skip repo-scoped rules (`SG-DOC-03`, `SG-DOC-05`, `SG-DOC-06`). |
| `--strict` | boolean | `false` | Treat any `WARN` finding as blocking (exit `1`). |
| `--config <path>` | string | auto (`<repoRoot>/.shiftgate.json`, or `<targetDir>/.shiftgate.json` outside Git) | Explicit config path. Missing explicit path, unreadable config, or invalid JSON exits `2`. |
| `--rule <id>` | repeatable string | all applicable rules | Run only the specified rule ID(s), e.g. `--rule SG-DOC-05`. Unknown ID exits `2`. |
| `--help`, `-h` | boolean | `false` | Print usage to `stdout` and exit `0`. |
| `--version`, `-v` | boolean | `false` | Print `shiftgate <version>` to `stdout` and exit `0`. |

**Invalid combinations (exit `2`)**:
- `--no-host` combined with `--no-repo` (nothing to audit).
- Unknown subcommand (anything other than `doctor` in v0.1).

### 2.3 Exit Codes

| Code | Meaning |
|---|---|
| `0` | Audit completed with `fail === 0` (and `warn === 0` when `--strict` is set). |
| `1` | Audit completed with `fail > 0` (or `warn > 0` when `--strict` is set). |
| `2` | Usage error: invalid subcommand/flag, nonexistent `targetDir`, invalid `.shiftgate.json`, unknown rule ID, or `--no-host --no-repo`. |

---

## 3. Configuration File (`.shiftgate.json`)

Optional. Auto-loaded from `<repoRoot>/.shiftgate.json` (or `<targetDir>/.shiftgate.json` if not in a git repo) unless overridden by `--config <path>`. Unspecified keys inherit defaults.

```json
{
  "allowedRuntimes": ["node"],
  "ignorePaths": [],
  "summaryFiles": ["SUMMARY.md", "PROJECT-SUMMARY.md", "项目摘要.md"],
  "budgets": {
    "agentsMaxLines": 200,
    "handoffMaxLines": 150,
    "summaryMaxLines": 500,
    "summaryMaxBytes": 25600,
    "summaryFailBytes": 102400
  },
  "rules": {
    "SG-DOC-01": { "enabled": true, "severity": "WARN", "allowlistPatterns": [], "domainLeakPatterns": [] },
    "SG-DOC-02": { "enabled": true, "severity": "WARN", "allowlistSkills": [] },
    "SG-DOC-03": { "enabled": true, "severity": "WARN" },
    "SG-DOC-04": { "enabled": true, "severity": "FAIL" },
    "SG-DOC-05": { "enabled": true, "severity": "WARN" },
    "SG-DOC-06": { "enabled": true, "severity": "WARN" }
  }
}
```

### Validation Rules (exit `2` on violation)

Shared text reads require a regular file of at most 1 MiB. This includes
`.shiftgate.json`, whose top-level value must be a JSON object.

- `allowedRuntimes`: array containing only `"node"`, `"bun"`, `"deno"`. Omitting it leaves the default guess, which `SG-DOC-05` completes from lockfiles found in the repository; providing it pins the policy and is never extended.
- `ignorePaths`: array of non-empty relative path strings (matched as normalized POSIX path prefixes or exact segments; no third-party glob dependency).
- `budgets.*`: positive integers (`> 0`), with `summaryFailBytes >= summaryMaxBytes`.
- `rules.<id>.enabled`: boolean.
- `rules.<id>.severity`: `"FAIL"` or `"WARN"` (note: rules with sub-findings of mixed severity like `SG-DOC-04` and `SG-DOC-06` apply explicit severity overrides only if the user explicitly configured `rules.<id>.severity`).
- `allowlistPatterns` / `domainLeakPatterns`: array of valid JavaScript regex strings (invalid regex exits `2`).

---

## 4. Rule Specifications (`SG-DOC-01` .. `SG-DOC-06`)

### Common Finding Structure
Every finding emitted by any rule MUST contain:
- `ruleId`: `"SG-DOC-01"` .. `"SG-DOC-06"`
- `code`: stable kebab-case sub-code (e.g. `"parent-instruction-bubbling"`)
- `scope`: `"host"` | `"repo"`
- `severity`: `"FAIL"` | `"WARN"`
- `path`: absolute path to the offending file/directory (or `null` if global config is absent)
- `line`: 1-based line number (or `null` if file/directory-level)
- `message`: concise factual description of what was detected
- `hint`: concrete remediation step

---

### `SG-DOC-01` — L0 Global Instruction Contamination & Source-of-Truth Hygiene
- **Scope**: `host`
- **Default Severity**: `WARN`
- **Inputs** (skip missing files silently):
  - `<homeDir>/.zcode/AGENTS.md`
  - `<homeDir>/.claude/CLAUDE.md`
  - `<homeDir>/.codex/AGENTS.md`, `<homeDir>/.codex/AGENTS.override.md`
  - `<homeDir>/.gemini/GEMINI.md`
  - `<homeDir>/.config/opencode/AGENTS.md`
  - `<homeDir>/.qwen/QWEN.md`
- **Detection Logic**:
  1. **`l0-project-path-leak`**: Any line (not matched by `allowlistPatterns`) contains a hardcoded workspace project path matching `/(?:~\/Projects\/|\/home\/[^/\s]+\/Projects\/|\/Users\/[^/\s]+\/Projects\/|[A-Za-z]:\\Users\\[^\\\s]+\\Projects\\)[^\s`'")]+/i`.
  2. **`l0-sibling-repo-leak`**: When `repoRoot` is available, discover sibling git repositories in `path.dirname(repoRoot)` (immediate subdirectories containing `.git`, excluding `path.basename(repoRoot)`). Filter out short/generic names (`length < 4` or in built-in generic stop-list: `docs`, `test`, `tests`, `tools`, `core`, `main`, `home`, `work`, `code`, `apps`, `packages`, `scripts`, `config`, `utils`). If any remaining sibling repo name appears as a whole token in an L0 file line (case-insensitive, not matched by `allowlistPatterns`) → emit `WARN`.
  3. **`l0-domain-pattern-leak`**: If user configured `domainLeakPatterns`, flag any matching line not exempted by `allowlistPatterns`.
  4. **`l0-missing-source-of-truth-rule`**: For any L0 file with `>= 20` non-empty lines (exempting tiny pointer files such as `@RTK.md`), verify whether it contains a source-of-truth / auto-memory-hint guard matching `/disk.*source of truth|source of truth|auto-?memory|unverified hint|磁盘为事实源|仓内文件|事实源/i`. If absent → emit `WARN`.
  5. **`l0-oversized`**: If any L0 file exceeds `budgets.agentsMaxLines` (default `200` lines) → emit `WARN`.
- **False-Positive Allowlist**:
  - Files `< 20` non-empty lines skip `l0-missing-source-of-truth-rule`.
  - Lines matching any regex in `rules["SG-DOC-01"].allowlistPatterns` are exempt from leak checks.

---

### `SG-DOC-02` — Global Skill Duplication, Broken Symlinks & Repo-Skill Leakage
- **Scope**: `host`
- **Default Severity**: `WARN`
- **Inputs** (scan existing dirs only):
  - Shared directory: `<homeDir>/.agents/skills/`
  - Client directories:
    - `zcode`: `<homeDir>/.zcode/skills/` (co-scans `~/.agents/skills`)
    - `opencode`: `<homeDir>/.config/opencode/skills/` (co-scans `~/.agents/skills`)
    - `codex`: `<homeDir>/.codex/skills/` (co-scans `~/.agents/skills`)
    - `gemini`: `<homeDir>/.gemini/skills/` (co-scans `~/.agents/skills`)
    - `claude`: `<homeDir>/.claude/skills/` (**does not** trigger symlink-alias duplicate against `~/.agents/skills` by default, since Claude relies on `~/.claude/skills` symlinks)
- **Detection Logic**:
  1. **`broken-skill-symlink`**: For any direct child entry in any scanned skills directory, if `lstatSync().isSymbolicLink()` and `statSync()` fails (`ENOENT`) → emit `WARN`.
  2. **`duplicate-skill-symlink`**: For co-scanning clients (`zcode`, `opencode`, `codex`, `gemini`), if `<clientDir>/<name>` is a symlink whose `realpathSync()` resolves inside `<homeDir>/.agents/skills/` (or shares the same `realpath` as an entry in `~/.agents/skills/`) → emit `WARN`.
  3. **`duplicate-skill-copy`**: For any client (including `claude`), if `<clientDir>/<name>` is a real directory (not symlink) AND `<homeDir>/.agents/skills/<name>` also exists as a separate real directory → emit `WARN` (divergent copies).
  4. **`non-skill-script-dir`**: If a direct subdirectory inside a client skills directory has NO `SKILL.md` file (and no nested `*/SKILL.md`) yet contains executable/shell scripts (`.sh`, `.ps1`, `.py`) → emit `WARN` (stray hook/script folder placed inside skills root).
  5. **`repo-scoped-skill-leak`**: For each skill with a `SKILL.md` (not listed in `allowlistSkills`), read the first 40 lines (frontmatter + title/intro). Flag if it contains:
     - Hardcoded project paths (same workspace regex as `SG-DOC-01`), OR
     - Sibling repo name match (same filtered sibling git-repo set as `SG-DOC-01`), OR
     - Strong single-repo workflow cues: `/\bclaudedocs\/|\bfor\s+[A-Z]{2,}\s+CLI\s+tool\b|\bPRs?\s+RTK\b|\bfor\s+RTK\b/i`.
- **False-Positive Allowlist**:
  - Skill folder names listed in `rules["SG-DOC-02"].allowlistSkills` skip `repo-scoped-skill-leak` and `non-skill-script-dir`.
  - Symlinks in `~/.claude/skills/` pointing to `~/.agents/skills/` are exempt from `duplicate-skill-symlink`.

---

### `SG-DOC-03` — Parent-Directory Instruction Bubbling & Dual-Entry Conflict
- **Scope**: `repo`
- **Default Severity**: `WARN`
- **Inputs**:
  - `repoRoot` (nearest ancestor containing `.git`, or `targetDir` if outside git)
  - Ancestor directories strictly above `repoRoot` up to and including `homeDir` (if `repoRoot` is inside `homeDir`; if outside `homeDir`, stop at filesystem root)
  - Instruction filenames checked: `AGENTS.md`, `AGENTS.override.md`, `CLAUDE.md`, `GEMINI.md`
- **Detection Logic**:
  1. **`parent-instruction-bubbling`**: For each ancestor directory strictly above `repoRoot` (walking upward to `homeDir`), if any of the checked instruction files exists → emit `WARN` with its absolute path. The finding reports file existence only: it must not claim that any specific agent loaded the file, because loading depends on the tool, version, and configuration. Message and hint must ask the user to confirm intentional sharing and verify actual loading behavior; relocating the file is not a universal fix.
  2. **`dual-entry-conflict`**: Inside `repoRoot` itself, if BOTH `AGENTS.md` and `CLAUDE.md` exist AND neither is a symlink to the other AND neither file is a thin pointer AND neither file is machine-generated → emit `WARN`. A thin pointer is `<= 5` non-empty lines in **either** direction (an `AGENTS.md` that says `@CLAUDE.md` counts just as a `CLAUDE.md` that says `@AGENTS.md`). A file is treated as machine-generated when it carries a `BEGIN:<name>` HTML comment marker or an `auto-generated` / `generated automatically` / `do not edit` marker, because tooling recreates such a block and it is not a maintained second source.
- **False-Positive Allowlist**:
  - Thin pointer in either direction (`<= 5` non-empty lines naming the other file) is accepted cleanly with zero warning.
  - A machine-generated stub beside a substantive file is accepted cleanly.
  - Symlinked `CLAUDE.md -> AGENTS.md` (or vice versa) is accepted cleanly.

---

### `SG-DOC-04` — Black-Box Global Memory Writers & Layer-2 Gitignore Baseline
- **Scope**: `host`
- **Default Severity**: `FAIL` for active global memory writers; `WARN` for missing Layer-2 global gitignore
- **Inputs**:
  - `<homeDir>/.codex/config.toml`
  - `<homeDir>/.serena/memories/global/`
  - Active MCP config files (skipping `*.bak*`):
    - `<homeDir>/.claude/settings.json`
    - `<homeDir>/.claude.json`
    - `<homeDir>/.gemini/settings.json`
    - `<homeDir>/.config/opencode/opencode.json`
  - Global git ignore file: `ctx.gitExcludesFile` (resolved from `git config --global --get core.excludesFile`, falling back to `<homeDir>/.config/git/ignore` only if explicitly configured or present)
- **Detection Logic**:
  1. **`codex-global-memory-enabled`** (`FAIL`): Parse `<homeDir>/.codex/config.toml` line-by-line tracking `[section]` headers (stripping `#` comments). If inside `[features]` a key `memories = true` is found → emit `FAIL`.
  2. **`serena-global-memory-populated`** (`FAIL`): If `<homeDir>/.serena/memories/global/` exists and contains `>= 1` non-hidden file (recursive) → emit `FAIL`.
  3. **`unscoped-mcp-memory-server`** (`FAIL`): In any readable active JSON MCP config, inspect `mcpServers` or `mcp.servers`. If a server entry references `@modelcontextprotocol/server-memory` (in `args` or `command`) AND does NOT define a scoped `env.MEMORY_FILE_PATH` → emit `FAIL`.
  4. **`missing-global-gitignore`** (`WARN`): Verify `core.excludesFile` points to an existing readable file (or default `~/.config/git/ignore` exists). If absent, emit `WARN`. If present, verify it contains `*.local.md` AND at least one agent-local metadata pattern (`.claude/worktrees/`, `.claude/settings.local.json`, `.serena/`, `.zcode/`, `.opencode/node_modules/`, `.cursor/worktrees/`). If missing baseline patterns → emit `WARN` (`incomplete-global-gitignore`).

---

### `SG-DOC-05` — Recursive Code-Layer Runtime Pollution
- **Scope**: `repo`
- **Default Severity**: `WARN`. Set `rules.SG-DOC-05.severity` to `"FAIL"` or use `--strict` to block.
- **Inputs**:
  - Recursive directory walk from `repoRoot`.
  - **Built-in skipped directories**: `.git`, `node_modules`, `dist`, `build`, `coverage`, `.next`, `.nuxt`, `.venv`, `target`, `__pycache__`, `.opencode/node_modules`.
  - User-configured `ignorePaths` are skipped (normalized POSIX relative prefix match).
- **Detection Logic**:
  0. **Effective `allowedRuntimes`**: when `allowedRuntimes` is absent from `.shiftgate.json` (the default `["node"]`), any `bun.lock`, `bun.lockb`, or `deno.lock` found in the walk adds that runtime to the effective set for this run. A repository shipping `bun.lock` therefore declares `bun`, and its own lockfile and API calls are not reported. When `allowedRuntimes` is written explicitly, it is used verbatim and is never extended — an explicit list is a decision, not a guess.
  1. **`disallowed-lockfile`** (`WARN` by default):
     - If `"bun"` NOT in the effective `allowedRuntimes`: flag any file named `bun.lock` or `bun.lockb` anywhere in the walked tree (including `.opencode/bun.lock`).
     - If `"deno"` NOT in the effective `allowedRuntimes`: flag any file named `deno.lock`.
  2. **`multi-lockfile-dir`** (`WARN` by default):
     - Lockfile set: `package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `bun.lock`, `bun.lockb`, `deno.lock`.
     - If any single walked directory contains `>= 2` files from this set → emit a finding on that directory listing the conflicting lockfiles.
  3. **`foreign-runtime-api`** (`WARN` by default):
     - Repository gate: only runs when the walk found a JavaScript/TypeScript toolchain — any of `package.json`, `deno.json`, `deno.jsonc`, `bunfig.toml`, `jsr.json`, `tsconfig.json`, or any file from the lockfile set. A Python or Go repository that vendors a `.js` bundle is not a JavaScript project, so the message "Node-only repository" would have been false.
     - Vendored sources are skipped: any path segment named `vendor`, `vendors`, `third_party`, or `third-party`.
     - Scanned source files: extensions `.js`, `.mjs`, `.cjs`, `.ts`, `.mts`, `.cts`, `.jsx`, `.tsx`, plus extensionless files starting with `#!` (max file size: `1 MiB`; larger files skipped). Markdown/JSON/YAML/text files are **never** scanned.
     - Comment awareness: ignore lines that are single-line `//` comments or inside `/* ... */` block comments; honor inline suppression `shiftgate-ignore SG-DOC-05` on the same line or immediately preceding line.
     - If `"bun"` NOT in the effective `allowedRuntimes`, flag:
       - Line 1 shebang: `/^#!.*\bbun\b/`
       - Import/require specifier: `/\b(?:from|import\s*\(|require\s*\()\s*["']bun:/`
       - Known `Bun.*` runtime API access: `/(?<![\w.$'"`])Bun\.(serve|file|write|spawn|spawnSync|sql|sqlite|password|hash|env|argv|main|version|which|sleep|peek|Glob|Transpiler|Build|build|CryptoHasher|connect|listen)\b/`
     - If `"deno"` NOT in the effective `allowedRuntimes`, flag:
       - Line 1 shebang: `/^#!.*\bdeno\b/`
       - Import specifier: `/\bfrom\s+["'](?:jsr:|https:\/\/deno\.land\/)/`
       - Known `Deno.*` runtime API access: `/(?<![\w.$'"`])Deno\.(serve|readTextFile|writeTextFile|Command|env|args|exit|stat|mkdir|remove|open|connect|listen|test|version)\b/`
- **False-Positive Allowlist**:
  - `allowedRuntimes` in `.shiftgate.json` (e.g. `["node", "bun"]`).
  - A lockfile the repository ships for a runtime it is not otherwise allowed to use, when `allowedRuntimes` was left at its default.
  - `ignorePaths` in `.shiftgate.json` (e.g. `["test/fixtures"]`).
  - Inline comment `// shiftgate-ignore SG-DOC-05` (same line or immediately preceding line).

---

### `SG-DOC-06` — Context-Rot Bloat in Entry, Handoff & Summary Files
- **Scope**: `repo`
- **Default Severity**: `WARN` (escalates to `FAIL` above hard summary byte ceiling)
- **Inputs** (checked at `repoRoot`; missing files skipped silently):
  - Entry files: `AGENTS.md`, `CLAUDE.md`
  - Handoff file: `HANDOFF.md`
  - Summary files: all filenames in `config.summaryFiles` (default `["SUMMARY.md", "PROJECT-SUMMARY.md", "项目摘要.md"]`)
- **Detection Logic**:
  1. **`oversized-entry-doc`** (`WARN`): `AGENTS.md` or `CLAUDE.md` has `lineCount > budgets.agentsMaxLines` (default `200`).
  2. **`oversized-handoff`** (`WARN`): `HANDOFF.md` has `lineCount > budgets.handoffMaxLines` (default `150`).
  3. **`oversized-summary-critical`** (`FAIL`): any configured summary file has `byteSize > budgets.summaryFailBytes` (default `102400` = 100 KiB).
  4. **`oversized-summary`** (`WARN`): any configured summary file does not trigger critical fail, yet has `lineCount > budgets.summaryMaxLines` (default `500`) OR `byteSize > budgets.summaryMaxBytes` (default `25600` = 25 KiB).
- **Line-Counting Convention**: count lines consistently whether or not a trailing newline is present (`content.length === 0 ? 0 : content.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n").length`).

---

## 5. Output Formats

### 5.1 JSON Output (`--json`)

Single UTF-8 JSON object written to `stdout` (schema version `0.1`):

```json
{
  "schemaVersion": "0.1",
  "tool": "shiftgate",
  "version": "0.1.0",
  "command": "doctor",
  "timestamp": "2026-12-02T01:00:00.000Z",
  "targetDir": "/abs/path/to/repo",
  "repoRoot": "/abs/path/to/repo",
  "options": {
    "host": true,
    "repo": true,
    "strict": false
  },
  "summary": {
    "status": "WARN",
    "fail": 0,
    "warn": 1,
    "pass": 5,
    "skipped": 0
  },
  "rules": [
    { "id": "SG-DOC-01", "scope": "host", "status": "PASS", "findingCount": 0 },
    { "id": "SG-DOC-02", "scope": "host", "status": "PASS", "findingCount": 0 },
    { "id": "SG-DOC-03", "scope": "repo", "status": "WARN", "findingCount": 1 },
    { "id": "SG-DOC-04", "scope": "host", "status": "PASS", "findingCount": 0 },
    { "id": "SG-DOC-05", "scope": "repo", "status": "PASS", "findingCount": 0 },
    { "id": "SG-DOC-06", "scope": "repo", "status": "PASS", "findingCount": 0 }
  ],
  "findings": [
    {
      "ruleId": "SG-DOC-03",
      "code": "parent-instruction-bubbling",
      "scope": "repo",
      "severity": "WARN",
      "path": "/abs/path/to/parent/AGENTS.md",
      "line": null,
      "message": "Found a parent-directory instruction file above the repository root. Whether it affects an agent depends on the tool, version, and configuration: some may concatenate ancestor instruction files while others stop at the repository root. This scan does not confirm that any agent loaded it.",
      "hint": "Confirm whether this parent file is intentionally shared with every child repository, then verify whether each agent actually loads it. Do not move it as a generic fix; only relocate or scope it when the sharing is unintended."
    }
  ]
}
```

`summary.status` derivation:
- `"FAIL"` if `summary.fail > 0` (or `options.strict && summary.warn > 0`)
- `"WARN"` if `summary.fail === 0 && summary.warn > 0 && !options.strict`
- `"PASS"` otherwise

Rule-level `status`:
- `"SKIP"` if disabled by `--no-host` / `--no-repo` / `--rule` / config `enabled: false`
- `"FAIL"` if rule emitted any `FAIL` finding
- `"WARN"` if rule emitted only `WARN` findings
- `"PASS"` if rule emitted `0` findings

### 5.2 Terminal Output (Default)

Deterministic, plain-text-safe output (ANSI color optional only when `process.stdout.isTTY && !process.env.NO_COLOR`):

```text
shiftgate doctor v0.1.0
Target: /path/to/repo (repo root: /path/to/repo)

[PASS] SG-DOC-01  L0 global instructions
[PASS] SG-DOC-02  Global skills hygiene
[WARN] SG-DOC-03  Parent-directory bubbling & entry conflicts (1 finding)
       - [WARN] parent-instruction-bubbling: /path/to/AGENTS.md
         Hint: Confirm whether this parent file is intentionally shared with every child repository...
[PASS] SG-DOC-04  Black-box global memory & Layer-2 gitignore
[PASS] SG-DOC-05  Code-layer runtime boundaries
[PASS] SG-DOC-06  Handoff & summary context budgets

Summary: 0 FAIL, 1 WARN, 5 PASS, 0 SKIP (exit 0)
```

---

## 6. Reference Implementation Layout (Phase 1.2)

```text
package.json                 # "type": "module", "bin": { "shiftgate": "./bin/shiftgate.mjs" }, "engines": { "node": ">=24.0.0" }, zero dependencies
.shiftgate.json              # Dogfood config for Shiftgate itself (e.g. ignorePaths: ["test/fixtures"])
bin/
  shiftgate.mjs              # #!/usr/bin/env node — arg parsing, dispatch, exit codes
lib/
  config.mjs                 # Default config + .shiftgate.json loader & strict validation
  doctor.mjs                 # Orchestrator (pure function accepting injectable ctx)
  format.mjs                 # Terminal & JSON report renderers
  utils/
    fs.mjs                   # Safe reads, line counting, bounded recursive walk
    git.mjs                  # repoRoot discovery & core.excludesFile lookup
  rules/
    doc01-l0.mjs             # SG-DOC-01
    doc02-skills.mjs         # SG-DOC-02
    doc03-bubbling.mjs       # SG-DOC-03
    doc04-memory.mjs         # SG-DOC-04
    doc05-runtime.mjs        # SG-DOC-05
    doc06-bloat.mjs          # SG-DOC-06
test/
  rules.test.mjs             # Unit tests per rule on isolated os.tmpdir() fixtures (true positives + zero false positives)
  cli.test.mjs               # End-to-end CLI spawn tests (--json, --strict, --no-host, --no-repo, exit codes 0/1/2)
```

---

## 7. Phase 1.2 Verification & Acceptance Matrix

Implementation is `PASS` only when **all** of the following pass with `node --test` (100% isolated in `os.tmpdir()`, zero mutations to real `$HOME`):

1. **`SG-DOC-01`**:
   - True positive: global L0 containing hardcoded `~/Projects/foo`, sibling repo name, or missing source-of-truth rule on `>= 20`-line file triggers `WARN`.
   - Zero false positive: clean global L0 with source-of-truth guard, tiny `@RTK.md` pointer file, and allowlisted pattern pass with `0` findings.
2. **`SG-DOC-02`**:
   - True positive: `~/.zcode/skills/x -> ~/.agents/skills/x` symlink duplicate, broken symlink, stray `hooks/*.sh` dir, and repo-scoped skill (`for RTK CLI tool`) all trigger `WARN`.
   - Zero false positive: `~/.claude/skills/x -> ~/.agents/skills/x` symlink, clean generic skill, and `allowlistSkills` entry pass with `0` findings.
3. **`SG-DOC-03`**:
   - True positive: parent dir above `.git` containing `AGENTS.md`, and repo containing both substantive `AGENTS.md` and `CLAUDE.md`, both trigger `WARN`.
   - Zero false positive: clean ancestor tree + thin `CLAUDE.md` (`@AGENTS.md`) pass with `0` findings.
4. **`SG-DOC-04`**:
   - True positive: Codex `[features] memories = true`, populated `~/.serena/memories/global/note.md`, unscoped `@modelcontextprotocol/server-memory` trigger `FAIL`; missing global gitignore triggers `WARN`.
   - Zero false positive: Codex `memories = false`, empty/absent Serena dir, scoped `MEMORY_FILE_PATH`, and valid global gitignore pass with `0` findings.
5. **`SG-DOC-05`**:
   - True positive (explicit `allowedRuntimes: ["node"]`): nested `bun.lock`, `.opencode/bun.lock`, dual `package-lock.json` + `pnpm-lock.yaml`, `Bun.serve()`, `from "bun:sqlite"`, `#!/usr/bin/env bun`, `Deno.readTextFile()` trigger `WARN`.
   - Zero false positive: comments mentioning `Bun.serve()`, `// shiftgate-ignore SG-DOC-05`, Markdown docs, `allowedRuntimes: ["node", "bun"]`, and `ignorePaths` pass with `0` findings. A repository that ships `bun.lock` passes under the default policy, while an explicit `allowedRuntimes: ["node"]` still reports it. Sources under `third_party/`, and any `.js` file in a repository with no JS/TS toolchain, are not reported.
6. **`SG-DOC-06`**:
   - True positive: `HANDOFF.md` >150 lines (`WARN`), `AGENTS.md` >200 lines (`WARN`), summary file >500 lines (`WARN`), summary file >100 KiB (`FAIL`).
   - Zero false positive: files within budgets pass with `0` findings.
7. **CLI & Dogfood Smoke Tests**:
   - `--json` outputs valid JSON matching §5.1; `--strict` elevates `WARN` to exit `1`; invalid flag / invalid `.shiftgate.json` / `--no-host --no-repo` exits `2`.
   - Running `node bin/shiftgate.mjs doctor /path/to/repo` runs with 0 crashes, passes `SG-DOC-01`/`02`/`04`/`05`/`06` on the cleaned host, and accurately surfaces `SG-DOC-03` for `/path/to/AGENTS.md`.
   - Running `node bin/shiftgate.mjs doctor /path/to/bloated-repo --no-host` accurately surfaces `SG-DOC-06` (`FAIL` on a 192KB summary file).
