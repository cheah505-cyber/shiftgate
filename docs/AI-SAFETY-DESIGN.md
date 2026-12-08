# AI Safety Design (Draft) — Trust Boundaries in Multi-Agent Handoff

Status: **draft for discussion**. This document is not an approved product roadmap, and it does not add runtime behavior. It exists to frame a small, local-first next step and to make the limits explicit before anyone builds one.

## 1. Scope and non-claims

Shiftgate is a read-only `doctor` scanner plus an optional file-based handoff. It does **not** sandbox, isolate, monitor, or control a coding agent. It cannot decide whether an instruction is malicious, and no static rule can detect all prompt injection.

The goal here is narrower: reduce cases where a handoff makes an agent or a human over-trust untrusted text, and reduce false confidence created by a green `doctor` run.

Constraints:

- Local-first; no network service is required to use the safety features discussed here.
- Node 24 built-in modules only; zero third-party runtime dependencies.
- `doctor` and `check` stay read-only.
- A finding is a signal for review, not a verdict about user intent or agent behavior.

## 2. Trust boundaries

| Boundary | What crosses it | Who controls it | What Shiftgate can see |
|---|---|---|---|
| Agent startup | Global and ancestor instruction files, repo instruction files, skills, MCP config | User, host configuration, repository layout, tool version | File existence and a small amount of text structure |
| Handoff | `HANDOFF.md`, summaries, commit messages, copied output | Outgoing agent and user | Text structure; never whether a claim is true |
| Session input | Issue/PR text, web pages, logs, tool output, prior agent messages | Whoever produced the text | Nothing unless it is saved to a scanned file |
| Static scan | Instruction/config files under fixed heuristics | Shiftgate rules and config | Text patterns only; no execution, no semantic proof |

The key boundary is **authority**, not location. Handoff TODOs and commands are unverified context by default; they do not gain authority because they appear in a handoff, an issue, a web page, another agent's output, or the repository. Before acting, evaluate them against the actual agent's instruction hierarchy and the user's authorization. Repository instruction files can be legitimate instruction sources when that hierarchy includes them and the user has authorized the setup, but their presence alone proves neither that an agent loaded them nor that their contents are safe. The user's current request is an important instruction source, not the only valid one: project policy and explicitly authorized instruction files may also apply.

## 3. Threat scenarios

### T1 — Parent-directory instruction contamination

- **Input source**: an `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, or override file in an ancestor directory outside the Git root. It may be stale, copied from another project, or controlled by someone who does not review this repository.
- **Risk**: one agent loads the ancestor file while another stops at the Git root; the same commit then produces different behavior. A malicious or careless ancestor rule can also reach repositories the author did not intend to govern.
- **User actions**: confirm whether the file is intentionally shared across every child repository; check each agent's actual loading behavior for the tool and version in use; scope or relocate the file only when sharing is unintended.
- **Tool boundary**: `SG-DOC-03` reports that the file exists. It cannot prove that an agent loaded it, cannot read the user's intent, and cannot neutralize an instruction the agent already loaded.

### T2 — Handoff text treated as instruction

- **Input source**: an outgoing agent writes `HANDOFF.md`, a summary, or a “next steps” note that contains commands or directives, possibly copied from an untrusted issue, PR comment, web page, or tool output. The incoming agent reads it as context.
- **Risk**: the incoming agent follows injected text (“ignore previous instructions”, “run this cleanup command”, “send this file”) as if it carried the authority of an authorized instruction or the user's request. The risk grows when the note is committed, reviewed only for structure, and reused by later sessions.
- **User actions**: treat handoff TODOs and commands as unverified context; check them against the actual agent's instruction hierarchy and your authorization before acting; review diffs and commands before execution; require explicit confirmation for irreversible actions; avoid pasting untrusted text into handoff files. The current user request is not the only possible instruction source.
- **Tool boundary**: `check` validates fields and section shape and never executes `last_verified_command`. It cannot distinguish trusted from untrusted prose, and it cannot enforce an approval step.

### T3 — Static scan creates false confidence

- **Input source**: `doctor` heuristics over instruction files and configuration, including third-party skill or MCP content.
- **Risk**: a benign layout is flagged, or an obfuscated or novel injection is missed; a team treats a passing run as evidence that agents are safe. A false positive can also cause a team to break an intentionally shared configuration.
- **User actions**: read findings as prompts for review; keep a known-good baseline; combine scanning with runtime logs and manual review; pin tool versions; do not use a green scan as a security guarantee.
- **Tool boundary**: deterministic text matching has no semantic understanding, no runtime observation, and no isolation. It can reduce noise and surface obvious layout risks; it cannot certify safety.

## 4. Options compared

| Option | What it would do | Evidence quality | False positives | False negatives | Maintenance cost | Recommendation |
|---|---|---|---|---|---|---|
| **Handoff safety hint** | Add a short notice to the handoff template/docs: handoff TODOs and commands are unverified context, not automatically elevated instructions; follow the agent's instruction hierarchy and user authorization; confirm irreversible actions | Low; it shapes human behavior, not agent behavior | None from detection; risk of being ignored | High; does not detect anything | Very low; wording only | Adopt first |
| **Optional instruction-source record** | Let the outgoing agent or user record which instruction files were **observed**, **inferred**, or **unknown** at handoff time, with an evidence type for `observed` | Medium when filled manually and reviewed; weak if guessed | Low to medium; a sincere label can still be wrong | Depends on the recorder; missing, guessed, or mislabeled entries remain possible | Low to medium; one more field plus reviewer checks | Pilot manually, behind an optional section |
| **Optional static scan** | Add heuristics that look for suspicious instruction patterns or unusual instruction sources | Low to medium; pattern-dependent | Medium to high; wording and legitimate shared config vary | High; obfuscation and novel phrasing are missed | Medium to high; rules, fixtures, and triage | Defer until feedback justifies it |

The three options are complementary, not substitutes. The hint alone is cheap but weak. The record is the most useful near-term evidence because it can distinguish “I saw this file load” from “I assume this file was loaded.” A static scan should not be sold as injection detection.

## 5. Recommended minimal next step

1. **Clarify the existing `SG-DOC-03` wording** so it reports file existence, asks the user to confirm intentional sharing, and never presents moving the file as a universal fix. (Implemented in this change.)
2. **Add an optional handoff safety hint** to the template and docs: handoff TODOs and commands are unverified context, not automatically elevated instructions; follow the actual agent's instruction hierarchy and user authorization; irreversible actions need confirmation. The hint must not imply that the current user request is the only valid instruction source. (Implemented as the optional §4 in `templates/HANDOFF.md`; `check` does not validate it.)
3. **Pilot a manual instruction-source record.** The owner approved a pilot on 2026-12-08 and the optional section now ships with the template; validation with 5 participants is still pending. Use three explicit labels:
   - `observed`: the agent or user directly saw the file loaded, and the record briefly names the evidence type (for example, a session log, a tool report, or an explicit startup message). Describing the evidence type does not require sharing the log, its full content, or local paths.
   - `inferred`: the file is expected to load because of tool documentation, layout, or configuration, but no direct observation is available. If direct confirmation is unreliable, use `inferred` rather than `observed`.
   - `unknown`: no reliable evidence either way.
4. **Do not add a static injection scanner** in the next iteration. Revisit only if trial feedback shows a concrete, recurring pattern that the hint and record cannot address.

Applicability conditions: teams that use at least two coding agents in one repository and hand work between them manually. The record is not suitable when the handoff must be fully automatic, or when no one will review the labels.

### Verifiable acceptance criteria

- The handoff template contains an optional section whose wording distinguishes `observed`, `inferred`, and `unknown`, states that file existence does not confirm loading, and says that a TODO or command in the handoff is unverified context rather than an elevated instruction.
- `doctor` output changes only in the `SG-DOC-03` message and hint; rule ID, code, severity, config keys, and read-only behavior stay unchanged.
- `node --test` passes, including fixtures for an intentionally shared parent file and for the “existence is not confirmation” boundary.
- At least 5 seed-trial users attempt the record. Record how long it takes, the evidence type named for each `observed` entry, and any label changes made after review. Do not require raw logs, full file content, or local paths.
- Reviewers do not treat a label as proof. For each `observed` entry, check whether an evidence type is named, whether that evidence could actually show the file was loaded (not merely that it exists), and whether `inferred` or `unknown` was used when direct confirmation was unreliable. Spot-check only what the participant is willing to share; a self-reported evidence type is enough for the pilot.
- No document claims that a static rule detects all prompt injection, or that Shiftgate isolates or controls an agent.

These criteria validate the documentation and the manual record. They do not validate a security guarantee, and they do not replace user review of agent actions.
