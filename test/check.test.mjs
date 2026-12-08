import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

const BIN = path.resolve(import.meta.dirname, "..", "bin", "shiftgate.mjs");
const tempDirs = [];
const FAKE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), "shiftgate-home-"));
tempDirs.push(FAKE_HOME);

function tempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "shiftgate-check-"));
  tempDirs.push(dir);
  return dir;
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function runCli(args, cwd = os.tmpdir(), env = {}) {
  return spawnSync(process.execPath, [BIN, ...args], {
    cwd,
    encoding: "utf8",
    timeout: 5000,
    env: {
      ...process.env,
      NO_COLOR: "1",
      HOME: FAKE_HOME,
      XDG_CONFIG_HOME: path.join(FAKE_HOME, ".config"),
      ...env,
    },
  });
}

function handoff({
  status = "PAUSED",
  updated_at = new Date().toISOString(),
  work_unit_id = "SG-001-FIXTURE",
  next_action = "Write the next action now",
  acceptance = "Check passes with zero failures",
  last_verified_command = "node --test",
  nextBody = "1. Do the next action.",
  recovery = "cat AGENTS.md",
} = {}) {
  return [
    "---",
    `status: "${status}"`,
    `updated_at: "${updated_at}"`,
    `work_unit_id: "${work_unit_id}"`,
    `next_action: "${next_action}"`,
    `acceptance: "${acceptance}"`,
    `last_verified_command: "${last_verified_command}"`,
    "---",
    "",
    "# HANDOFF — fixture",
    "",
    "## 1. Pause point",
    "",
    "- Nothing is being edited.",
    "",
    "## 2. Next action & acceptance",
    "",
    nextBody,
    "",
    "## 3. Recovery commands",
    "",
    "```bash",
    "cd .",
    recovery,
    "```",
    "",
  ].join("\n");
}

function fixture(overrides) {
  const root = tempDir();
  write(path.join(root, "AGENTS.md"), "# Agents\n");
  write(path.join(root, "HANDOFF.md"), handoff(overrides));
  return root;
}

function check(root, extra = []) {
  const result = runCli(["check", root, "--json", ...extra]);
  let report = null;
  try {
    report = JSON.parse(result.stdout);
  } catch {
    report = null;
  }
  return { ...result, report };
}

function statusOf(report, id) {
  return report.checks.find((item) => item.id === id)?.status;
}

function hashTree(root) {
  const hashes = {};
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        hashes[path.relative(root, full)] = fs
          .readFileSync(full)
          .toString("base64");
      }
    }
  };
  walk(root);
  return hashes;
}

function gitEnv(home, date) {
  return {
    HOME: home,
    XDG_CONFIG_HOME: path.join(home, ".config"),
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.com",
    GIT_AUTHOR_DATE: date,
    GIT_COMMITTER_DATE: date,
  };
}

function git(args, cwd, home, date) {
  return spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...gitEnv(home, date) },
  });
}

function committedRepo(mutate = () => {}, dates = {}) {
  const root = tempDir();
  const home = path.join(root, "home");
  fs.mkdirSync(home, { recursive: true });
  const updated = dates.updated ?? new Date().toISOString();
  const commitDate = dates.commitDate ?? `${updated.slice(0, 10)}T12:00:00Z`;

  write(path.join(root, "AGENTS.md"), "# Agents\n");
  write(path.join(root, "HANDOFF.md"), handoff({ updated_at: updated }));

  assert.equal(git(["init", "-q"], root, home, commitDate).status, 0);
  assert.equal(git(["add", "-A"], root, home, commitDate).status, 0);
  assert.equal(
    git(["commit", "-qm", "init"], root, home, commitDate).status,
    0,
  );
  mutate(root);
  return root;
}

after(() => {
  for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true });
});

test("check passes every applicable gate on a clean non-git fixture", () => {
  const root = fixture();
  const { status, report } = check(root);

  assert.equal(status, 0);
  assert.equal(report.schemaVersion, "0.2");
  assert.equal(report.command, "check");
  assert.equal(report.version, "0.2.3");
  assert.equal(report.summary.fail, 0);
  assert.equal(report.summary.warn, 0);
  assert.equal(statusOf(report, "GIT_STATE"), "SKIP");
  assert.equal(statusOf(report, "INDEX_LINKS"), "SKIP");
  assert.equal(statusOf(report, "HANDOFF_PRESENT"), "PASS");
  assert.equal(statusOf(report, "FRONTMATTER_FIELDS"), "PASS");
  assert.equal(statusOf(report, "TIMESTAMPS"), "PASS");
  assert.equal(statusOf(report, "VERIFY_COMMAND"), "PASS");
  assert.equal(statusOf(report, "BODY_SECTIONS"), "PASS");
  assert.equal(statusOf(report, "RECOVERY_PATHS"), "PASS");
  assert.equal(statusOf(report, "SECRETS"), "PASS");
});

test("HANDOFF_PRESENT fails when HANDOFF.md is missing", () => {
  const root = tempDir();
  write(path.join(root, "AGENTS.md"), "# Agents\n");
  const { status, report } = check(root);

  assert.equal(status, 1);
  assert.equal(statusOf(report, "HANDOFF_PRESENT"), "FAIL");
});

test("FRONTMATTER_FIELDS rejects a missing field and an unknown status", () => {
  const missing = fixture();
  write(
    path.join(missing, "HANDOFF.md"),
    handoff().replace(/^next_action:.*\n/m, ""),
  );
  assert.equal(statusOf(check(missing).report, "FRONTMATTER_FIELDS"), "FAIL");

  const badStatus = fixture({ status: "MONITORING" });
  assert.equal(statusOf(check(badStatus).report, "FRONTMATTER_FIELDS"), "FAIL");
});

test("TIMESTAMPS rejects an unparseable value and a future value", () => {
  const unparseable = fixture({ updated_at: "not-a-date" });
  assert.equal(statusOf(check(unparseable).report, "TIMESTAMPS"), "FAIL");

  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const future = fixture({ updated_at: tomorrow });
  assert.equal(statusOf(check(future).report, "TIMESTAMPS"), "FAIL");
});

test("TIMESTAMPS rejects last_verified_at later than updated_at", () => {
  const later = fixture();
  const laterFile = path.join(later, "HANDOFF.md");
  const laterText = fs.readFileSync(laterFile, "utf8").replace(
    /^(updated_at: ".*")$/m,
    '$1\nlast_verified_at: "2099-01-01T00:00:00+08:00"',
  );
  write(laterFile, laterText);
  assert.equal(statusOf(check(later).report, "TIMESTAMPS"), "FAIL");

  const earlier = fixture();
  const earlierFile = path.join(earlier, "HANDOFF.md");
  write(
    earlierFile,
    fs.readFileSync(earlierFile, "utf8").replace(
      /^(updated_at: ".*")$/m,
      '$1\nlast_verified_at: "2000-01-01T00:00:00+08:00"',
    ),
  );
  assert.equal(statusOf(check(earlier).report, "TIMESTAMPS"), "PASS");

  // Optional fields stay unvalidated: a free-form value is ignored, not rejected.
  const freeform = fixture();
  const freeformFile = path.join(freeform, "HANDOFF.md");
  write(
    freeformFile,
    fs.readFileSync(freeformFile, "utf8").replace(
      /^(updated_at: ".*")$/m,
      "$1\nlast_verified_at: \"yesterday\"",
    ),
  );
  assert.equal(statusOf(check(freeform).report, "TIMESTAMPS"), "PASS");
});

test("TIMESTAMPS warns on a stale ACTIVE handoff but not on a paused one", () => {
  const old = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString();

  const active = fixture({ status: "ACTIVE", updated_at: old });
  assert.equal(statusOf(check(active).report, "TIMESTAMPS"), "WARN");

  const paused = fixture({ status: "PAUSED", updated_at: old });
  assert.equal(statusOf(check(paused).report, "TIMESTAMPS"), "PASS");

  const fresh = fixture({ status: "ACTIVE", updated_at: new Date().toISOString() });
  assert.equal(statusOf(check(fresh).report, "TIMESTAMPS"), "PASS");

  const strict = check(active, ["--strict"]);
  assert.equal(strict.status, 1);
});

test("VERIFY_COMMAND fails lifecycle commands and warns on unrecognised ones", () => {
  for (const command of ["shiftgate init", "shiftgate coldread", "shiftgate pause"]) {
    const root = fixture({ last_verified_command: command });
    assert.equal(statusOf(check(root).report, "VERIFY_COMMAND"), "FAIL", command);
  }

  const unknown = fixture({ last_verified_command: "echo hello" });
  assert.equal(statusOf(check(unknown).report, "VERIFY_COMMAND"), "WARN");

  const valid = fixture({ last_verified_command: "node --test" });
  assert.equal(statusOf(check(valid).report, "VERIFY_COMMAND"), "PASS");
});

test("BODY_SECTIONS rejects a missing section and an unnumbered next action", () => {
  const missing = fixture();
  write(
    path.join(missing, "HANDOFF.md"),
    handoff().replace(/## 3\. Recovery commands[\s\S]*$/, ""),
  );
  assert.equal(statusOf(check(missing).report, "BODY_SECTIONS"), "FAIL");

  const unnumbered = fixture({ nextBody: "Do the next action." });
  assert.equal(statusOf(check(unnumbered).report, "BODY_SECTIONS"), "FAIL");
});

test("RECOVERY_PATHS checks relative paths and skips absolute and ~/ paths", () => {
  const missing = fixture({ recovery: "cat missing.md" });
  assert.equal(statusOf(check(missing).report, "RECOVERY_PATHS"), "FAIL");

  const skipped = fixture({
    recovery: "cat /definitely/not/here.md\ncat ~/definitely/not/here.md\ncat AGENTS.md",
  });
  assert.equal(statusOf(check(skipped).report, "RECOVERY_PATHS"), "PASS");
});

test("INDEX_LINKS fails dead links and warns on dynamic-state rows", () => {
  const dead = fixture();
  write(path.join(dead, "INDEX.md"), "# Index\n\n[missing](./missing.md)\n");
  assert.equal(statusOf(check(dead).report, "INDEX_LINKS"), "FAIL");

  const dynamic = fixture();
  write(
    path.join(dynamic, "INDEX.md"),
    "# Index\n\n| Path | Role |\n|---|---|\n| [AGENTS.md](./AGENTS.md) | 当前状态 |\n",
  );
  assert.equal(statusOf(check(dynamic).report, "INDEX_LINKS"), "WARN");

  const valid = fixture();
  write(
    path.join(valid, "INDEX.md"),
    "# Index\n\n[AGENTS](./AGENTS.md)\n",
  );
  assert.equal(statusOf(check(valid).report, "INDEX_LINKS"), "PASS");
});

test("SECRETS fails on a high-confidence private key pattern", () => {
  const root = fixture();
  fs.appendFileSync(
    path.join(root, "AGENTS.md"),
    "\n-----BEGIN PRIVATE KEY-----\n",
  );
  assert.equal(statusOf(check(root).report, "SECRETS"), "FAIL");
});

test("GIT_STATE is SKIP outside a git repository", () => {
  const root = fixture();
  assert.equal(statusOf(check(root).report, "GIT_STATE"), "SKIP");
});

test("GIT_STATE passes on a clean committed tree whose commit day matches", () => {
  const root = committedRepo();
  assert.equal(statusOf(check(root).report, "GIT_STATE"), "PASS");
});

test("GIT_STATE fails a dirty tree under PAUSED", () => {
  const root = committedRepo((repo) => {
    write(path.join(repo, "dirty.txt"), "uncommitted\n");
  });
  assert.equal(statusOf(check(root).report, "GIT_STATE"), "FAIL");
});

test("GIT_STATE warns instead of failing when only HANDOFF.md is uncommitted", () => {
  const root = committedRepo((repo) => {
    fs.appendFileSync(path.join(repo, "HANDOFF.md"), "\n");
  });
  assert.equal(statusOf(check(root).report, "GIT_STATE"), "WARN");
});

test("check disables fsmonitor for every Git invocation", () => {
  const root = committedRepo();
  const trace = path.join(tempDir(), "git.log");
  const result = runCli(["check", root, "--strict"], os.tmpdir(), { GIT_TRACE2_EVENT: trace });
  assert.equal(result.status, 0, result.stdout);
  const calls = fs.readFileSync(trace, "utf8").trimEnd().split("\n")
    .map((line) => JSON.parse(line)).filter(({ event }) => event === "start");
  assert.equal(calls.length, 3);
  for (const { argv } of calls) assert.deepEqual(argv.slice(3, 5), ["-c", "core.fsmonitor=false"]);
});

test("check.disabled skips a gate and an empty reason is a usage error", () => {
  const root = fixture();
  write(
    path.join(root, ".shiftgate.json"),
    JSON.stringify({ check: { disabled: { SECRETS: "not applicable here" } } }),
  );
  const { report } = check(root);
  assert.equal(statusOf(report, "SECRETS"), "SKIP");

  write(
    path.join(root, ".shiftgate.json"),
    JSON.stringify({ check: { disabled: { SECRETS: "" } } }),
  );
  assert.equal(check(root).status, 2);
});

test("check --strict elevates a WARN to exit 1", () => {
  const root = fixture({ last_verified_command: "echo hello" });
  assert.equal(check(root).status, 0);
  assert.equal(check(root, ["--strict"]).status, 1);
});

test("check leaves every file in the target directory unchanged", () => {
  const root = fixture();
  write(path.join(root, "INDEX.md"), "# Index\n\n[AGENTS](./AGENTS.md)\n");
  const before = hashTree(root);

  assert.equal(check(root).status, 0);
  assert.deepEqual(hashTree(root), before);
});

test("SECRETS detects sk-proj- and gho_ shaped keys", () => {
  const openai = fixture();
  fs.appendFileSync(
    path.join(openai, "AGENTS.md"),
    "\nsk-proj-abcdefghijklmnopqrstuvwxyz\n",
  );
  assert.equal(statusOf(check(openai).report, "SECRETS"), "FAIL");

  const github = fixture();
  fs.appendFileSync(
    path.join(github, "AGENTS.md"),
    "\ngho_abcdefghijklmnopqrstuvwxyz\n",
  );
  assert.equal(statusOf(check(github).report, "SECRETS"), "FAIL");
});

test("TIMESTAMPS rejects timestamps without a timezone", () => {
  const dateOnly = fixture({ updated_at: "2026-12-02" });
  assert.equal(statusOf(check(dateOnly).report, "TIMESTAMPS"), "FAIL");

  const numeric = fixture({ updated_at: "12345" });
  assert.equal(statusOf(check(numeric).report, "TIMESTAMPS"), "FAIL");
});

test("VERIFY_COMMAND rejects shiftgate complete and ahp pause", () => {
  for (const command of ["shiftgate complete", "ahp pause"]) {
    const root = fixture({ last_verified_command: command });
    assert.equal(statusOf(check(root).report, "VERIFY_COMMAND"), "FAIL", command);
  }
});

test("INDEX_LINKS warns on a Current status heading", () => {
  const root = fixture();
  write(path.join(root, "INDEX.md"), "# Index\n\n## Current status\n\n- idle\n");
  assert.equal(statusOf(check(root).report, "INDEX_LINKS"), "WARN");
});

test("INDEX_LINKS allows prose mentioning next action in a description cell", () => {
  const root = fixture();
  write(
    path.join(root, "INDEX.md"),
    "# Index\n\n| Path | Role |\n|---|---|\n| [HANDOFF.md](./HANDOFF.md) | Single source of truth for current working state and next action |\n",
  );
  assert.equal(statusOf(check(root).report, "INDEX_LINKS"), "PASS");
});

test("check.disabled rejects an unknown check id with exit 2", () => {
  const root = fixture();
  write(
    path.join(root, ".shiftgate.json"),
    JSON.stringify({ check: { disabled: { NOT_A_CHECK: "reason" } } }),
  );
  assert.equal(check(root).status, 2);
});

test("GIT_STATE compares UTC days across timezone offsets and warns on mismatch", () => {
  const commitDate = "2024-01-01T16:30:00Z";
  const sameDay = committedRepo(undefined, { updated: "2024-01-02T00:30:00+08:00", commitDate });
  assert.equal(statusOf(check(sameDay).report, "GIT_STATE"), "PASS");
  const differentDay = committedRepo(undefined, { updated: "2024-01-01T00:30:00+08:00", commitDate });
  const result = check(differentDay);
  assert.equal(result.status, 0);
  assert.equal(statusOf(result.report, "GIT_STATE"), "WARN");
  assert.equal(check(differentDay, ["--strict"]).status, 1);
});

test("INDEX_LINKS decodes %20 and handles angle destinations with titles", () => {
  const root = fixture();
  write(path.join(root, "with space.md"), "# Target\n");
  const index = path.join(root, "INDEX.md");
  write(index, '[encoded](with%20space.md#here) and [with title](<with space.md> "a (title)")\n');
  assert.equal(statusOf(check(root).report, "INDEX_LINKS"), "PASS");
  write(index, '[missing](<missing%20file.md> "title")\n');
  assert.equal(statusOf(check(root).report, "INDEX_LINKS"), "FAIL");
  write(index, '[invalid](with space.md) and [invalid escape](bad%XZ.md)\n');
  assert.equal(statusOf(check(root).report, "INDEX_LINKS"), "WARN");
});

test("check rejects null and array config roots as usage errors", () => {
  for (const content of ["null", "[]"]) {
    const root = fixture();
    write(path.join(root, ".shiftgate.json"), content);
    const result = check(root);
    assert.equal(result.status, 2);
    assert.match(result.stderr, /^shiftgate: config root must be a JSON object\n$/);
  }
});

test("check and doctor reject oversized and directory inputs", () => {
  for (const [create, reason] of [
    [(file) => write(file, Buffer.alloc(1024 * 1024 + 1)), /too large/],
    [(file) => fs.mkdirSync(file), /not a regular file/],
  ]) {
    const root = tempDir();
    create(path.join(root, "HANDOFF.md"));
    const { report } = check(root);
    assert.equal(statusOf(report, "HANDOFF_PRESENT"), "FAIL");
    assert.match(report.checks[0].message, reason);
    const coldread = runCli(["coldread", "score", path.join(root, "HANDOFF.md"), root]);
    assert.equal(coldread.status, 2);
    assert.match(coldread.stderr, /cannot read answer file/);
    create(path.join(root, ".shiftgate.json"));
    for (const command of ["check", "doctor"]) {
      const result = runCli([command, root]);
      assert.equal(result.status, 2, result.stderr);
      assert.match(result.stderr, reason);
    }
  }
});

test("check and doctor reject FIFOs without blocking", { skip: process.platform === "win32" }, () => {
  const root = tempDir();
  const fifo = (name) => {
    const result = spawnSync("mkfifo", [path.join(root, name)], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
  };
  fifo("HANDOFF.md");
  fifo("AGENTS.md");
  fifo("INDEX.md");
  const { report } = check(root);
  assert.equal(statusOf(report, "HANDOFF_PRESENT"), "FAIL");
  assert.match(report.checks[0].message, /not a regular file/);
  assert.equal(runCli(["doctor", root, "--no-host"]).status, 0);
  const coldread = runCli(["coldread", "score", path.join(root, "HANDOFF.md"), root]);
  assert.equal(coldread.status, 2, coldread.error?.message ?? coldread.stderr);
  assert.match(coldread.stderr, /cannot read answer file/);
  fifo(".shiftgate.json");
  for (const args of [["check", root], ["doctor", root, "--no-host"]]) {
    const result = runCli(args);
    assert.equal(result.status, 2, result.error?.message ?? result.stderr);
    assert.match(result.stderr, /not a regular file/);
  }
});

test("check accepts a regular HANDOFF.md at exactly 1 MiB", () => {
  const root = fixture();
  const file = path.join(root, "HANDOFF.md");
  fs.appendFileSync(file, Buffer.alloc(1024 * 1024 - fs.statSync(file).size, 0x0a));
  assert.equal(statusOf(check(root).report, "HANDOFF_PRESENT"), "PASS");
});

test("HANDOFF_PRESENT identifies a dangling symlink as unreadable", { skip: process.platform === "win32" }, () => {
  const root = tempDir();
  fs.symlinkSync("missing.md", path.join(root, "HANDOFF.md"));
  const { report } = check(root);
  assert.match(report.checks[0].message, /dangling symlink/);
});

test("check refuses a Unix socket for HANDOFF.md", { skip: process.platform === "win32" }, async (t) => {
  const root = tempDir();
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(path.join(root, "HANDOFF.md"), resolve);
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const { report } = check(root);
  assert.equal(statusOf(report, "HANDOFF_PRESENT"), "FAIL");
  assert.match(report.checks[0].message, /not a regular file/);
});
