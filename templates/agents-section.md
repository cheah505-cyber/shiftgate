
<!-- shiftgate:handoff -->
## Handoff contract

- Read `AGENTS.md`, then `INDEX.md` (if present), then `HANDOFF.md`. `HANDOFF.md` is the only source of truth for the current work unit.
- Before changing anything, run `shiftgate check`.
- At a pause: update `HANDOFF.md`, run `shiftgate check`, commit. `PAUSED` requires a clean tree.
- Do not rewrite history to make a check pass. If the state is wrong, record the correction.
