# Shiftgate — Index

Static file map for the Shiftgate repository. Do not store dynamic progress or session state here (see [HANDOFF.md](./HANDOFF.md)).

## Core Files

| Path | Role |
|---|---|
| [README.md](./README.md) | Human-facing quickstart, rules/gates overview, and honest limits |
| [AGENTS.md](./AGENTS.md) | Mandatory agent entry, read order, isolation & runtime boundaries |
| [INDEX.md](./INDEX.md) | This file: static repository map |
| [HANDOFF.md](./HANDOFF.md) | Single source of truth for current working state and next action |
| [.gitignore](./.gitignore) | Repository ignore rules |
| [.editorconfig](./.editorconfig) | Editor baseline: UTF-8/LF, two-space indent, final newline |
| [LICENSE](./LICENSE) | MIT license |
| [.github/workflows/ci.yml](./.github/workflows/ci.yml) | CI: `node --test`, `check --strict`, `doctor --no-host --strict` |

## Documentation (`docs/`)

| Path | Role | When to Read |
|---|---|---|
| [docs/LEVEL1-SPEC.md](./docs/LEVEL1-SPEC.md) | Level 1 specification: `init`, `check` (9 gates), `coldread`, `coldread score`, 6-field `HANDOFF.md` contract | Read before implementing or changing any Level 1 command |
| [docs/CONVERGENCE-DECISION.md](./docs/CONVERGENCE-DECISION.md) | Phase 2 decision: Shiftgate as the single public brand, AHP retirement sequence, protocol reduced to 2 tiers | Read before publishing, renaming, or retiring AHP |
| [docs/WORKTREE-WORKFLOW.md](./docs/WORKTREE-WORKFLOW.md) | Git worktree concurrency rules, verification, fast-forward merge, and cleanup | Read before parallel multi-agent editing or creating a task worktree |
| [docs/ROADMAP-AND-EXECUTION.md](./docs/ROADMAP-AND-EXECUTION.md) | Prioritized execution order (Phase 0 → Phase 4), guardrails, and acceptance criteria | Read when deciding what to execute next |
| [docs/DOCTOR-SPEC.md](./docs/DOCTOR-SPEC.md) | `shiftgate doctor` v0.1 specification (`SG-DOC-01`..`06`, CLI flags, config, exit codes, JSON/terminal formats, test matrix) | Read before implementing or testing `shiftgate doctor` |
| [docs/DESIGN-AND-STRATEGY.md](./docs/DESIGN-AND-STRATEGY.md) | Naming, 1a–1d architecture, 6 seed `doctor` rules, Open-Core strategy, trade-offs | Read when designing CLI specs, naming, or commercial boundaries |
| [docs/AI-SAFETY-DESIGN.md](./docs/AI-SAFETY-DESIGN.md) | Draft: multi-agent handoff trust boundaries, three threat scenarios, safety-option comparison, minimal next step and acceptance criteria | Read before proposing security features or changing handoff-safety wording |
| [docs/RESEARCH-2026-12-01.md](./docs/RESEARCH-2026-12-01.md) | Sourced 2026-12-01 research on mainstream harnesses, standards, memory frameworks, and academic papers | Read when citing external harness behavior or checking `UNVERIFIED` boundaries |
| [docs/ARTICLE-THREADS.md](./docs/ARTICLE-THREADS.md) | Comment threads maintained here, adopted from the retired AHP project; dev.to IDs, check commands, reply rules | Read before replying to a comment on any of the listed articles |
| [docs/REPO-SURVEY-2026-12.md](./docs/REPO-SURVEY-2026-12.md) | Observational survey: `doctor` v0.2.3 over 84 public repositories, 254 findings re-verified on disk, then the 0.2.4 re-measurement; denominators and limits | Read before citing hit counts, tuning a rule, or making claims about real-world precision |
| [docs/REPO-SURVEY-ARTICLE.md](./docs/REPO-SURVEY-ARTICLE.md) | The survey written up for publication (English); Chinese version at [docs/REPO-SURVEY-ARTICLE.zh-CN.md](./docs/REPO-SURVEY-ARTICLE.zh-CN.md) | Read before publishing the article or replying to a comment on it |

## CLI Implementation (`shiftgate` v0.2.4 — Level 0 + Level 1)

| Path | Role |
|---|---|
| [package.json](./package.json) | ESM package manifest (`0.2.4`, Node `>=24.0.0`, zero runtime dependencies) |
| [.shiftgate.json](./.shiftgate.json) | Repository dogfood config (sets the `SG-DOC-05` severity to `FAIL`) |
| [bin/shiftgate.mjs](./bin/shiftgate.mjs) | Executable CLI entrypoint (`doctor`, `init`, `check`, `coldread`, `coldread score`) |
| [lib/config.mjs](./lib/config.mjs) | Shared CLI `VERSION`, default config, `.shiftgate.json` loader & strict validation |
| [lib/doctor.mjs](./lib/doctor.mjs) | Level 0 `doctor` orchestrator & exit-code resolver (dependency-injected context) |
| [lib/format.mjs](./lib/format.mjs) | Terminal & JSON (`schemaVersion: "0.1"`) formatters |
| [lib/rules/](./lib/rules/) | Six deterministic `doctor` rules (`doc01-l0.mjs` .. `doc06-bloat.mjs`) |
| [lib/utils/](./lib/utils/) | Bounded read-only filesystem walk (`fs.mjs`) & git helpers (`git.mjs`) |
| [lib/handoff.mjs](./lib/handoff.mjs) | Frontmatter parser, section splitter, EOL detector, timestamp helpers |
| [lib/init.mjs](./lib/init.mjs) | Level 1 `init` (`--dry-run`, `--force`, byte-preserving `AGENTS.md` append) |
| [lib/check.mjs](./lib/check.mjs) | Level 1 `check` (9 read-only gates, JSON `schemaVersion: "0.2"`, `--strict`) |
| [lib/coldread.mjs](./lib/coldread.mjs) | Level 1 `coldread` prompt generator & 7-criterion form-only `coldread score` |
| [templates/](./templates/) | Level 1 templates (`HANDOFF.md`, `agents-section.md`) |
| [test/](./test/) | `node --test` suites (`rules`, `cli`, `init`, `check`, `coldread`) |
| [tools/survey/](./tools/survey/) | Research helper for the repository survey: sample list, clone-and-run script, on-disk verifier (not published, not in CI) |
