# Survey helpers

Research tooling for [docs/REPO-SURVEY-2026-12.md](../../docs/REPO-SURVEY-2026-12.md).
It is not part of the published package (it is outside `package.json`'s `files`
allowlist) and it is not run in CI.

| File | Role |
|---|---|
| `sample.tsv` | The 84 sampled repositories: `owner/name`, size in KB, stars, primary language |
| `run.sh` | Shallow-clone every sample entry, run `doctor --no-host --json`, aggregate |
| `aggregate.mjs` | Re-verify each finding against the clone on disk, write `summary.json` |

```bash
SURVEY_ROOT=/tmp/sg-survey ./tools/survey/run.sh
```

`run.sh` writes clones under `$SURVEY_ROOT/work` and one report per repository
under `$SURVEY_ROOT/out`. Expect roughly 500 MB and a few minutes for this sample.
Delete `$SURVEY_ROOT` when finished.

Two properties keep the measurement honest, and both are easy to lose by accident:

- `--config` points at an empty JSON object, so a sampled repository's own
  `.shiftgate.json` cannot change the severities used to judge it.
- `--no-host` is always set: `SG-DOC-01`, `02`, and `04` audit the local machine,
  not the repository, so including them would measure this workstation.
