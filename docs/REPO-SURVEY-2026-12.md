# Repository survey — December 2026

An observational study of what `shiftgate doctor` **reports** on real public
repositories. It measures the tool's output, not its effect on collaboration: no
participant was interviewed and no change was made to any sampled repository.

- Tool: `shiftgate` `0.2.3` (baseline) and `0.2.4` (re-measurement on the same sample)
- Date: 2026-12-08
- Mode: `doctor <repo> --no-host --json --config <empty>`
- Sample: 84 public repositories
- Raw per-finding records: regenerate with `tools/survey/run.sh` (see the bottom of this file)

## Question

Three questions, each answerable from the tool's own output:

1. On repositories nobody wrote for this tool, how often does it report anything?
2. When it reports something, is the claim factually true on disk?
3. Of the true claims, how many point at something a maintainer would recognise as a problem?

## Method

**Sampling.** Candidates came from the GitHub search API, sorted by stars, with
`archived:false fork:false` and a size window to keep clones tractable:

```text
language:JavaScript  stars:300..20000 pushed:>2025-06-01 size:1000..80000
language:TypeScript  stars:300..20000 pushed:>2025-06-01 size:1000..80000
language:Python      stars:300..20000 pushed:>2025-06-01 size:1000..80000
language:Go          stars:300..20000 pushed:>2025-06-01 size:1000..80000
language:Rust        stars:300..20000 pushed:>2025-06-01 size:1000..80000
topic:bun            stars:200..50000 size:500..40000
topic:deno           stars:200..50000 size:500..40000
```

The first 8–27 results of each query were kept, deduplicated by full name, giving
84 repositories. The exact list with size and stars is `tools/survey/sample.tsv`.

**Isolation.** Each repository is a `--depth 1` clone under `/tmp`, so no sampled
repository's change history is present. `--config` points at an empty object, which
overrides any `.shiftgate.json` a sampled repository happens to commit: every
repository is judged by the same defaults.

**Measurement surface.** `--no-host` skips `SG-DOC-01`, `02`, `04`, which audit the
local machine rather than the repository. `check` was not used at all: it requires
`HANDOFF.md`, and no sampled repository has one. What remains measurable is
`SG-DOC-03`, `SG-DOC-05`, and `SG-DOC-06`.

**Verification.** Every finding was re-checked against the clone by reading the
files directly — the lockfile is listed, the line contains the API call, the entry
file is counted with a different line-counting routine. The verifier never imports
the rule code it is checking.

## Sample

| Language | Repositories |
|---|---|
| TypeScript | 27 |
| JavaScript | 23 |
| Python | 12 |
| Go | 12 |
| Rust | 9 |
| none reported by GitHub (a curated list) | 1 |
| **Total** | **84** |

Stars range from 3,856 to 33,419. All 84 cloned and produced a report; there were
no clone or runtime failures.

Opportunities — how many repositories could trigger a rule at all:

| Condition | Repositories | Files or directories |
|---|---|---|
| has `AGENTS.md` at the root | 20 | — |
| has `CLAUDE.md` at the root | 13 | — |
| has both | 9 | 33 entry files |
| has `HANDOFF.md` | 0 | — |
| ships at least one lockfile | 51 | 80 lockfile directories |
| two or more lockfiles in one directory | — | 2 |
| ships `bun.lock` / `bun.lockb` at the root | 5 | — |
| ships `deno.lock` at the root | 0 | — |

These denominators matter more than the hit counts: a rule that cannot apply to 64
repositories cannot produce a false negative there either.

## Results (0.2.3 baseline)

17 of 84 repositories (20.2 %) produced at least one finding; 67 were clean.

| Code | Rule | Findings | Repositories | Factually true | Eligible population |
|---|---|---|---|---|---|
| `foreign-runtime-api` | `SG-DOC-05` | 229 | 11 | 229 | any repository with `.js`/`.ts` sources |
| `disallowed-lockfile` | `SG-DOC-05` | 18 | 9 | 18 | 51 repositories with a lockfile |
| `oversized-entry-doc` | `SG-DOC-06` | 3 | 3 | 3 | 33 entry files |
| `multi-lockfile-dir` | `SG-DOC-05` | 2 | 2 | 2 | 80 lockfile directories |
| `dual-entry-conflict` | `SG-DOC-03` | 2 | 2 | 2 | 9 repositories with both files |
| `oversized-handoff` | `SG-DOC-06` | 0 | 0 | — | 0 repositories with `HANDOFF.md` |
| **Total** | | **254** | **17** | **254 (100 %)** | |

### The 17 repositories with findings

| Repository | Language | Root lockfile | AGENTS.md | CLAUDE.md | Findings | Reading |
|---|---|---|---|---|---|---|
| `C4illin/ConvertX` | TS | `bun.lock` | — | — | 83 | ships Bun; 1 lockfile + 82 API hits |
| `honojs/hono` | TS | `pnpm-lock.yaml` | — | — | 55 | Bun/Deno adapters and benchmarks |
| `AmanVarshney01/create-better-t-stack` | TS | `bun.lock` | 64 | — | 29 | ships Bun |
| `ahmedkhaleel2004/gitdiagram` | TS | `bun.lock` | 5 | 98 | 27 | ships Bun; Next.js writes `AGENTS.md` |
| `dmtrKovalenko/fff` | Rust | — | 79 | 79 | 22 | `packages/fff-bun`, two lockfiles in `packages/` |
| `kriasoft/react-starter-kit` | TS | `bun.lock` | 63 | 5 | 14 | ships Bun; `CLAUDE.md` is a thin pointer |
| `serverless-dns/serverless-dns` | JS | — | — | — | 9 | `src/core/deno/` runtime target |
| `ccusage/ccusage` | Rust | `pnpm-lock.yaml` | 16 | — | 6 | four `nix/tools/*/bun.lock` |
| `eggjs/egg` | TS | — | 206 | — | 1 | entry file over the 200-line budget |
| `Automattic/harper` | Rust | `pnpm-lock.yaml` | 228 | — | 1 | entry file over budget |
| `sqlc-dev/sqlc` | Go | — | — | 269 | 1 | entry file over budget |
| `NVIDIA/auto-ontology` | Python | — | 76 | 50 | 1 | documented split between the two files |
| `sweetalert2/sweetalert2` | JS | `bun.lock` | — | — | 1 | ships Bun |
| `stitionai/devika` | Python | — | — | — | 1 | `ui/bun.lockb` |
| `panva/jose` | TS | `package-lock.json` | — | — | 1 | `tap/run-deno.ts` |
| `capricorn86/happy-dom` | TS | `package-lock.json` | — | — | 1 | Bun test under `packages/` |
| `JoeanAmier/TikTokDownloader` | Python | — | — | — | 1 | vendored minified bundle |

## What the verification showed

**Every factual claim held: 254 of 254.** The lockfile exists, the line contains
the API call, the entry file is longer than the budget. There was no case of the
tool pointing at a path that does not exist or a line that does not say what the
message claims.

**Only 5 of 254 (2.0 %) point at something a maintainer would plausibly fix:**

- `oversized-entry-doc` ×3 — `AGENTS.md` at 206 and 228 non-empty lines, `CLAUDE.md`
  at 269, against a 200-line budget. This is the cleanest signal in the study.
- `multi-lockfile-dir` ×2 — `bun.lock` and `package-lock.json` coexist in
  `hono/benchmarks/query-param` and in `fff/packages`.

**246 of 254 (96.9 %) are true but driven by the default `allowedRuntimes: ["node"]`
policy, not by a defect.** Twelve of the 13 repositories flagged by `SG-DOC-05` ship
Bun or Deno support by design — a root `bun.lock`, a `packages/fff-bun` package, an
`adapters/bun` directory, a `src/core/deno/` target, a `tap/run-deno.ts` test
runner. Under a policy that matched what they ship, those 12 would emit nothing.
The finding text is accurate; the configuration is what makes it noise.

**3 of 254 (1.2 %) disagree with the maintainer's intent:**

1. `JoeanAmier/TikTokDownloader` — a Python project. The hit is
   `static/js/sdk-glue.js:2991`, a minified third-party SDK bundle whose banner
   reads `/* V 1.0.0.64-fix.01 */`, inside an environment-detection idiom:
   `"object" == typeof Deno && Deno && "object" == typeof Deno.version`. The line
   does access `Deno.version`, so the claim is true, but the repository is not a
   JavaScript project and the code is not its own.
2. `NVIDIA/auto-ontology` — `AGENTS.md` states in its own text that setup and
   embedding guidance lives there while maintainer conventions stay on
   `CLAUDE.md`. The split is deliberate and documented; the rule sees two
   substantive regular files and reports a possible conflict.
3. `ahmedkhaleel2004/gitdiagram` — `AGENTS.md` is five non-empty lines written by
   `next dev` (`<!-- BEGIN:nextjs-agent-rules -->`), not a maintained entry file.
   The suggested remedy — "replace `CLAUDE.md` with a thin pointer" — would remove
   the substantive document and keep the generated stub.

## What this implies for the tool

1. **`SG-DOC-05` should read the repository's own runtime declaration.** When a
   repository ships `bun.lock`/`bun.lockb`/`deno.lock`, or holds the runtime's code
   under an `adapters/`, `packages/*-bun`, `src/*/deno`, or `runtime-tests/` path,
   the default `["node"]` policy is answering a question nobody asked. Either
   extend `allowedRuntimes` from observed lockfiles, or report it as a note rather
   than a `WARN`.
2. **`foreign-runtime-api` should ignore vendored and minified sources.** One hit
   in 229 came from a third-party bundle in a non-JavaScript repository. Skipping
   `static/`, `vendor/`, `dist/`, and files whose average line length marks them as
   minified would remove it without touching the 228 intentional hits.
3. **`dual-entry-conflict` needs a symmetric pointer test and a generated-file
   exemption.** It recognises only `CLAUDE.md` as a thin pointer; `gitdiagram` has
   the relationship the other way round. It also treats machine-written blocks as
   maintained documents.
4. **`SG-DOC-06` is the rule that earned its place.** Three hits, three real, zero
   noise, and a denominator small enough to explain.

## Re-measurement with 0.2.4

`0.2.4` implements the first three items above. The same 84 clones were re-scanned
with the new build — same sample, same day, same verifier:

| Code | 0.2.3 | 0.2.4 | What changed |
|---|---|---|---|
| `foreign-runtime-api` | 229 (11 repos) | 11 (3 repos) | 218 hits were in repositories that ship a Bun/Deno lockfile, or carry no JS toolchain at all |
| `disallowed-lockfile` | 18 (9 repos) | 0 | every one was the repository declaring its own runtime |
| `dual-entry-conflict` | 2 (2 repos) | 1 (1 repo) | `gitdiagram`'s generated Next.js stub is now exempt |
| `multi-lockfile-dir` | 2 (2 repos) | 2 (2 repos) | unchanged, deliberately |
| `oversized-entry-doc` | 3 (3 repos) | 3 (3 repos) | unchanged, deliberately |
| **Total** | **254 (17 repos)** | **17 (9 repos)** | 76 of 84 repositories are now clean |

All 17 remaining findings were verified on disk again, 17 of 17 true. The three
repositories still reporting `foreign-runtime-api` — `panva/jose` (`tap/run-deno.ts`),
`capricorn86/happy-dom` (`test/bun/Bun.test.js`), and `serverless-dns` (`src/core/deno/`,
`src/server-deno.ts`) — use Deno or Bun **without** shipping the matching lockfile, so
the tool cannot tell from the tree that the runtime is intended. That is now a
question worth asking rather than a guess.

`NVIDIA/auto-ontology` still reports `dual-entry-conflict`. Its split is deliberate and
documented, but "the split is intentional" is not something a file scanner can decide;
the hint now says so, and suppressing it automatically would hide the same shape in
repositories where the split is accidental.

One correction found during this re-measurement: the first version of the generated
stub exemption also matched the phrase "do not edit", which appears in ordinary
guidance (`Do not edit pyproject.toml` in `auto-ontology`'s `CLAUDE.md`). That silently
suppressed a real conflict, so the marker set was narrowed to `BEGIN:<name>`,
`auto-generated`, `machine-generated`, and `generated automatically`.

## Limitations

- **`parent-instruction-bubbling` was never exercised.** Clones live under `/tmp`
  with no instruction file above them, so the bubbling half of `SG-DOC-03` was
  measured at 0 by construction. This study says nothing about it.
- **Shallow clones.** Submodules are absent, so a `Bun.*` call inside a submodule
  would be missed. The direction of that error is under-reporting.
- **No history.** Only the current tree is measured; a repository that migrated off
  Bun last year and left a lockfile behind is measured as it stands today.
- **`check` was not measured at all.** No sampled repository has `HANDOFF.md`, so
  the nine `check` gates have no data here.
- **One sample, one day.** Star-sorted sampling favours popular repositories;
  small or personal repositories, which are closer to the tool's intended user, are
  under-represented. Nothing here is a rate that generalises beyond these 84.
- **The classification of "actionable" is judgment.** The mechanical verdict (true
  or false on disk) is reproducible; the reading in the last column of the table is
  mine.

## Reproducing

```bash
SURVEY_ROOT=/tmp/sg-survey tools/survey/run.sh
```

The script clones each entry of `tools/survey/sample.tsv`, runs
`doctor --no-host --json --config <empty>`, then calls `aggregate.mjs`, which
re-verifies every finding against the clone and writes `summary.json`. The 84 clones
came to 1.4 GB on the machine that ran this survey; a handful of large repositories
dominate that figure, so treat it as an order of magnitude, not a guarantee. Delete the
directory when finished. This directory is a research helper: it is outside
`package.json`'s `files` allowlist and is not run in CI.
