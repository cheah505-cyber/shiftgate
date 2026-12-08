# 254 findings, 100% accurate, 2% actionable

*A tool that grades its own repository proves very little. So I pointed Shiftgate's `doctor` at 84 public repositories I do not maintain, re-checked every finding by hand, and then fixed what the numbers exposed.*

Shiftgate ships a read-only command called `doctor` that looks for wiring problems around coding agents: instruction files above the repository root, global configuration, mixed package managers, and entry documents that have grown too large. Its own repository passes with zero warnings. That is the least interesting sentence I could write about it.

So on 2026-12-08 I ran `doctor` 0.2.3 over 84 public repositories, recorded every finding, and then re-read each one from disk with a separate script that does not import the rule code it is checking.

The headline is uncomfortable and useful: **254 findings, all 254 factually true, and only 5 that a maintainer would plausibly fix.**

## Method

Candidates came from the GitHub search API, star-sorted, with `archived:false fork:false` and a size window. Seven queries: JavaScript, TypeScript, Python, Go, Rust, plus the `bun` and `deno` topics. The first 8–27 results of each were kept and deduplicated, giving 84 repositories — 27 TypeScript, 23 JavaScript, 12 Python, 12 Go, 9 Rust, and one curated list with no primary language. Stars range from 3,856 to 33,419.

Three choices matter more than the sample:

- **`--no-host`.** Three of the six rules (`SG-DOC-01`, `02`, `04`) audit the local machine — global instructions, global skills, global memory. Including them would have measured my workstation, not the repositories.
- **`--config <empty>`.** A sampled repository's own `.shiftgate.json` cannot change the severities used to judge it. Without this, one repository could silence the rule it was being tested for.
- **Independent verification.** Every finding was re-checked against the clone by reading the file: the lockfile is listed, the line contains the claim, the entry file is counted with a different routine.

`check` — the nine-gate handoff contract — was not measured at all. None of the 84 repositories has a `HANDOFF.md`, so it has nothing to say here.

## What came back

17 of 84 repositories produced at least one finding. 67 were clean.

| Code | Rule | Findings | Repos | True on disk | Eligible population |
|---|---|---|---|---|---|
| `foreign-runtime-api` | SG-DOC-05 | 229 | 11 | 229 | repos with JS/TS sources |
| `disallowed-lockfile` | SG-DOC-05 | 18 | 9 | 18 | 51 with a lockfile |
| `oversized-entry-doc` | SG-DOC-06 | 3 | 3 | 3 | 33 entry files |
| `multi-lockfile-dir` | SG-DOC-05 | 2 | 2 | 2 | 80 lockfile directories |
| `dual-entry-conflict` | SG-DOC-03 | 2 | 2 | 2 | 9 with both files |
| `oversized-handoff` | SG-DOC-06 | 0 | 0 | — | 0 with `HANDOFF.md` |

The denominators are the point. 20 repositories have an `AGENTS.md`, 13 have a `CLAUDE.md`, and 9 have both — so a dual-entry rule can only ever speak about 9 repositories out of 84. A rule that cannot apply cannot be a false negative either, and reporting hit counts without that number is just marketing.

## Three buckets

**5 findings worth fixing (2.0%).** Three entry documents are over the 200-line budget: `eggjs/egg` at 206 lines, `Automattic/harper` at 228, and `sqlc-dev/sqlc`'s `CLAUDE.md` at 269. Two directories hold two lockfiles at once: `honojs/hono`'s benchmark fixture and `dmtrKovalenko/fff`'s `packages/`.

**246 findings (96.9%) that are true but meaningless.** Twelve of the 13 repositories flagged by `SG-DOC-05` ship Bun or Deno support by design: a root `bun.lock`, a `packages/fff-bun` package, an `adapters/bun` directory, a `src/core/deno/` target, a `tap/run-deno.ts` test runner. The rule's default policy is `allowedRuntimes: ["node"]`, so it answers "is this a Node-only repository?" with a guess — and the guess is wrong for exactly the projects that bothered to support more than one runtime.

**3 findings (1.2%) that disagree with the maintainer's intent.**

1. `JoeanAmier/TikTokDownloader` is a **Python** project. The hit is `static/js/sdk-glue.js:2991` — a minified third-party SDK bundle with a version banner, sitting inside an environment-detection idiom: `"object" == typeof Deno && Deno && "object" == typeof Deno.version`. The line does touch `Deno.version`. The repository is not a Node-only project, and the code is not its own.
2. `NVIDIA/auto-ontology`'s `AGENTS.md` states in its own text that setup guidance lives there while maintainer conventions stay on `CLAUDE.md`. The split is deliberate and documented; the rule saw two substantive files.
3. `ahmedkhaleel2004/gitdiagram`'s `AGENTS.md` is five lines written by `next dev` behind `<!-- BEGIN:nextjs-agent-rules -->`. The suggested remedy — "replace `CLAUDE.md` with a thin pointer" — would have deleted the real document and kept the generated stub.

## What 0.2.4 changed

Three fixes, each traceable to a specific line of evidence above, and one deliberate non-fix:

- **The default policy now follows what the repository declares.** A `bun.lock`, `bun.lockb`, or `deno.lock` anywhere in the tree adds that runtime to the effective set for the run. An explicit `allowedRuntimes` in `.shiftgate.json` is used verbatim and never extended — an explicit list is a decision, not a guess.
- **`foreign-runtime-api` only scans JavaScript projects.** It requires a manifest (`package.json`, `deno.json`, `bunfig.toml`, `jsr.json`, `tsconfig.json`, …) or a lockfile somewhere in the tree, and it skips anything under `vendor/`, `vendors/`, `third_party/`, or `third-party/`.
- **`dual-entry-conflict` accepts a pointer in either direction**, and exempts a file a tool regenerates.
- **`oversized-entry-doc` was left alone.** Three hits, three real, zero noise. It earned its place.

Re-scanning the same 84 clones with 0.2.4:

| | 0.2.3 | 0.2.4 |
|---|---|---|
| Findings | 254 | 17 |
| Repositories with findings | 17 | 9 |
| Clean repositories | 67 | 76 |

All 17 remaining findings were re-verified on disk again: 17 of 17 true. Eleven are in three repositories that use Deno or Bun **without** shipping the matching lockfile (`panva/jose`, `capricorn86/happy-dom`, `serverless-dns`), which the tool cannot infer from the tree. That is now a question worth asking instead of a guess dressed as a verdict.

## The fix had a bug, and the re-measurement caught it

My first version of the generated-file exemption also matched the phrase "do not edit". That is ordinary guidance — `auto-ontology`'s `CLAUDE.md` says "Do not edit `pyproject.toml` manually for deps" — so the file was treated as machine-generated and a real conflict vanished. Re-running the same sample is what surfaced it: the count dropped by one more than I could explain.

The marker set is now `BEGIN:<name>`, `auto-generated`, `machine-generated`, and `generated automatically`. The lesson is not subtle: a fix that only moves numbers in the direction you wanted is not evidence that it works.

## Limits

- **The bubbling half of `SG-DOC-03` was never exercised.** Clones live under `/tmp` with no instruction file above them, so `parent-instruction-bubbling` was measured at zero by construction. This study says nothing about it.
- **Shallow clones miss submodules**, so a `Bun.*` call inside one is invisible. The error direction is under-reporting.
- **One sample, one day, star-sorted.** Popular repositories are over-represented; small personal repositories, which are closer to the intended user, are not.
- **"Actionable" is judgment.** The mechanical verdict (true or false on disk) is reproducible; deciding that a 206-line entry file is a problem is mine.
- **No `HANDOFF.md` anywhere**, so none of the nine `check` gates has data here.

## Method over metrics

If there is one transferable lesson from writing a rule-based checker, it is that **a rule that fires is not a rule that helps**. The 2% figure only exists because every hit was re-read; without that step, 254 sounds like a finding, and 17 sounds like a regression.

Both numbers are the same project on the same day. The difference is a `--config` flag, three honest fixes, and the willingness to re-run the sample that made the tool look bad.

The survey, its 84-repository sample, and the verifier are in the repository under `tools/survey/`; the full table with denominators and limits is `docs/REPO-SURVEY-2026-12.md`.

```sh
npx --yes shiftgate@0.2.4 doctor
```

If you use more than one coding agent in the same repository, the seed trial is still open: share a redacted first-run result, including the boring ones.
