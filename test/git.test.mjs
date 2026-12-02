import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { findRepoRoot, hasGitMarker } from "../lib/utils/git.mjs";
import { findSiblingRepos } from "../lib/utils/fs.mjs";

test("repository markers distinguish directories and worktree files", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "shiftgate-marker-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const repo = path.join(root, "validrepo");
  const empty = path.join(repo, "nested");
  fs.mkdirSync(path.join(repo, ".git"), { recursive: true });
  fs.mkdirSync(path.join(empty, ".git"), { recursive: true });
  assert.equal(hasGitMarker(empty), false);
  assert.equal(findRepoRoot(empty), null);
  fs.writeFileSync(path.join(repo, ".git", "HEAD"), "ref: refs/heads/main\n");
  assert.equal(hasGitMarker(repo), true);
  assert.equal(findRepoRoot(empty), repo);

  const worktree = path.join(root, "worktree");
  fs.mkdirSync(worktree);
  fs.writeFileSync(path.join(worktree, ".git"), "gitdir: /some/path\n");
  assert.equal(hasGitMarker(worktree), true);
  assert.equal(findRepoRoot(worktree), worktree);
  fs.writeFileSync(path.join(worktree, ".git"), "not a git marker\n");
  assert.equal(hasGitMarker(worktree), false);
  fs.writeFileSync(path.join(worktree, ".git"), `gitdir: ${"x".repeat(4096)}`);
  assert.equal(hasGitMarker(worktree), false);

  const emptySibling = path.join(root, "emptyrepo");
  fs.mkdirSync(path.join(emptySibling, ".git"), { recursive: true });
  assert.deepEqual(findSiblingRepos(repo), []);
  fs.writeFileSync(path.join(worktree, ".git"), "gitdir: /some/path\n");
  assert.deepEqual(findSiblingRepos(repo), ["worktree"]);
});
