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
