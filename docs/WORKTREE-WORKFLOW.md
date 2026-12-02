# Worktree Workflow (Layer 3)

This guide defines how multiple agents work on Shiftgate concurrently without
overwriting each other or modifying the main checkout by accident.

## Parallel vs sequential

- **Parallel editing**: enforce **1 active agent = 1 isolated git worktree +
  1 independent branch**. Never let two agents edit the same worktree or branch.
- **Sequential handoff on one branch**: use `pause` → confirm a clean tree →
  `next agent start`. Do not start the next agent while the tree is dirty.

## Start a worktree

Run one line per task. Put the worktree outside the repository, preferably under
`/tmp/wt/<repo>-<task>`, so parent workspace files cannot bubble in via
`SG-DOC-03`:

```sh
mkdir -p /tmp/wt && git -C <repo> worktree add -b <branch> /tmp/wt/<repo>-<task> main
```

## Verify inside the worktree

Run every check from the worktree, never from the main checkout:

```sh
cd /tmp/wt/<repo>-<task>
node --test
./bin/shiftgate.mjs doctor /tmp/wt/<repo>-<task>
```

## Review, merge, and clean up

Review the branch diff, then fast-forward only. Remove the worktree and branch
after the merge succeeds:

```sh
git merge --ff-only <branch> && git worktree remove <wt-path> && git branch -d <branch>
```

Do not merge a dirty worktree. Do not delete a worktree that still has
uncommitted changes.

## Layer 4 baseline

- Follow `.editorconfig` for every edit: UTF-8, LF, two-space indentation,
  final newline.
- For untrusted third-party repositories, enable the harness **Folder Trust**
  or sandbox before running tools that execute code.
