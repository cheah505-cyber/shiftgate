import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { renderAgentsAppend, runInit } from "../lib/init.mjs";

const BIN = path.resolve(import.meta.dirname, "..", "bin", "shiftgate.mjs");
const tempDirs = [];
const FAKE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), "shiftgate-home-"));
tempDirs.push(FAKE_HOME);

function tempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "shiftgate-init-"));
  tempDirs.push(dir);
  return dir;
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function runCli(args, cwd = os.tmpdir()) {
  return spawnSync(process.execPath, [BIN, ...args], {
    cwd,
    encoding: "utf8",
    timeout: 5000,
    env: { ...process.env, NO_COLOR: "1", HOME: FAKE_HOME, XDG_CONFIG_HOME: path.join(FAKE_HOME, ".config") },
  });
}

function assertOnlyAppended(before, after, expectedBlock) {
  assert.ok(after.length > before.length);
  assert.ok(after.subarray(0, before.length).equals(before));
  assert.equal(after.subarray(before.length).toString("utf8"), expectedBlock);
}

after(() => {
  for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true });
});

test("init creates HANDOFF.md and AGENTS.md in a fresh directory", () => {
  const root = tempDir();
  const result = runCli(["init", root]);

  assert.equal(result.status, 0, result.stderr);
  const handoff = read(path.join(root, "HANDOFF.md"));
  const agents = read(path.join(root, "AGENTS.md"));

  assert.match(handoff, /^---\nstatus: "ACTIVE"/);
  assert.match(handoff, new RegExp(`# HANDOFF — ${path.basename(root)}`));
  assert.doesNotMatch(handoff, /^cd /m);
  assert.match(handoff, /No project files have been edited and no checks have been run/);
  assert.ok(!handoff.includes("{{"));
  assert.ok(agents.includes("<!-- shiftgate:handoff -->"));
  assert.ok(agents.includes("## Handoff contract"));
  assert.match(agents, /INDEX\.md` \(if present\)/);
  assert.match(result.stdout.trim().split("\n").pop(), /--dry-run/);
});

test("init template ships the optional instruction-sources record", () => {
  const root = tempDir();
  assert.equal(runCli(["init", root]).status, 0);
  const handoff = read(path.join(root, "HANDOFF.md"));

  assert.match(handoff, /^## 4\. Instruction sources \(optional\)$/m);
  for (const label of ["observed", "inferred", "unknown"]) {
    assert.ok(handoff.includes(`\`${label}\``), label);
  }
  assert.match(handoff, /does not show that any agent loaded it/);
  assert.match(handoff, /unverified until the receiving agent checks it/);
});

test("init refuses to overwrite an existing HANDOFF.md without --force", () => {
  const root = tempDir();
  write(path.join(root, "HANDOFF.md"), "keep this\n");
  const result = runCli(["init", root]);

  assert.equal(result.status, 1);
  assert.equal(read(path.join(root, "HANDOFF.md")), "keep this\n");
  assert.equal(fs.existsSync(path.join(root, "AGENTS.md")), false);
});

test("init --force overwrites HANDOFF.md and appends AGENTS.md once", () => {
  const root = tempDir();
  write(path.join(root, "HANDOFF.md"), "old\n");
  write(path.join(root, "AGENTS.md"), "# Agents\n");

  assert.equal(runCli(["init", root, "--force"]).status, 0);
  assert.ok(read(path.join(root, "HANDOFF.md")).includes('status: "ACTIVE"'));
  assert.equal(read(path.join(root, "AGENTS.md")).split("<!-- shiftgate:handoff -->").length, 2);

  const before = fs.readFileSync(path.join(root, "AGENTS.md"));
  assert.equal(runCli(["init", root, "--force"]).status, 0);
  assert.ok(fs.readFileSync(path.join(root, "AGENTS.md")).equals(before));
});

test("init leaves AGENTS.md with the marker byte-for-byte untouched", () => {
  const root = tempDir();
  const agentsPath = path.join(root, "AGENTS.md");
  write(agentsPath, "# Agents\n\n<!-- shiftgate:handoff -->\n## Handoff contract\n");
  const before = fs.readFileSync(agentsPath);

  assert.equal(runCli(["init", root]).status, 0);
  assert.ok(fs.readFileSync(agentsPath).equals(before));
});

test("init appends to a LF AGENTS.md without changing existing bytes", () => {
  const root = tempDir();
  const agentsPath = path.join(root, "AGENTS.md");
  write(agentsPath, "# Agents\n\nline two\n");
  const before = fs.readFileSync(agentsPath);

  assert.equal(runCli(["init", root]).status, 0);
  const after = fs.readFileSync(agentsPath);
  assertOnlyAppended(
    before,
    after,
    renderAgentsAppend(before.toString("utf8")),
  );
  assert.ok(after.toString("utf8").includes("\n<!-- shiftgate:handoff -->"));
});

test("init appends to a CRLF AGENTS.md with CRLF endings", () => {
  const root = tempDir();
  const agentsPath = path.join(root, "AGENTS.md");
  write(agentsPath, "# Agents\r\n\r\nline two\r\n");
  const before = fs.readFileSync(agentsPath);

  assert.equal(runCli(["init", root]).status, 0);
  const after = fs.readFileSync(agentsPath);
  const expected = renderAgentsAppend(before.toString("utf8"));

  assertOnlyAppended(before, after, expected);
  assert.ok(expected.startsWith("\r\n<!-- shiftgate:handoff -->"));
  assert.ok(!/[^\r]\n/.test(after.toString("utf8")));
});

test("init appends to an AGENTS.md with no trailing newline without changing bytes", () => {
  const root = tempDir();
  const agentsPath = path.join(root, "AGENTS.md");
  write(agentsPath, "# Agents\n\nlast line");
  const before = fs.readFileSync(agentsPath);

  assert.equal(runCli(["init", root]).status, 0);
  const after = fs.readFileSync(agentsPath);
  const expected = renderAgentsAppend(before.toString("utf8"));

  assertOnlyAppended(before, after, expected);
  assert.ok(after.toString("utf8").includes("\n<!-- shiftgate:handoff -->"));
});

test("init matches an existing repo file's line ending", () => {
  const root = tempDir();
  write(path.join(root, "AGENTS.md"), "# Agents\r\n");
  assert.equal(runCli(["init", root]).status, 0);

  const handoff = read(path.join(root, "HANDOFF.md"));
  assert.ok(handoff.includes("\r\n"));
  assert.ok(!/[^\r]\n/.test(handoff));

  write(path.join(root, "HANDOFF.md"), "old\r\n");
  assert.equal(runCli(["init", root, "--force"]).status, 0);
  const forced = read(path.join(root, "HANDOFF.md"));
  assert.ok(!/[^\r]\n/.test(forced));
});

test("init --dry-run writes nothing and prints both planned files", () => {
  const root = tempDir();
  const result = runCli(["init", root, "--dry-run"]);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.includes("<!-- shiftgate:handoff -->"), true);
  assert.equal(result.stdout.includes('status: "ACTIVE"'), true);
  assert.equal(result.stdout.includes(root), true);
  assert.deepEqual(fs.readdirSync(root), []);
});

test("init rejects a missing target directory with exit 2", () => {
  const result = runCli(["init", path.join(os.tmpdir(), "shiftgate-init-missing-xyz")]);
  assert.equal(result.status, 2);
});

test("quickstart resolves a Git subdirectory to the root and passes before and after the first commit", () => {
  const root = path.join(tempDir(), "repository with spaces");
  const subdir = path.join(root, "sub dir");
  fs.mkdirSync(subdir, { recursive: true });
  const git = (...args) => {
    const result = spawnSync("git", args, {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, HOME: FAKE_HOME, XDG_CONFIG_HOME: FAKE_HOME, GIT_CONFIG_NOSYSTEM: "1" },
    });
    assert.equal(result.status, 0, result.stderr);
  };
  git("init", "-q");
  const dryRun = runCli(["init", subdir, "--dry-run"]);
  assert.equal(dryRun.status, 0, dryRun.stderr);
  assert.ok(dryRun.stdout.includes(`[dry-run] would write ${path.join(root, "HANDOFF.md")}`));
  assert.equal(fs.existsSync(path.join(root, "HANDOFF.md")), false);
  const initialized = runCli(["init"], subdir);
  assert.equal(initialized.status, 0, initialized.stderr);
  assert.ok(initialized.stdout.includes(`wrote ${path.join(root, "HANDOFF.md")}`));
  assert.deepEqual(fs.readdirSync(subdir), []);
  const before = runCli(["check", subdir]);
  assert.equal(before.status, 0, before.stdout);
  assert.match(before.stdout, /Summary: 0 FAIL, 1 WARN/);
  git("add", "-A");
  git("-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "Initial handoff");
  const after = runCli(["check", subdir]);
  assert.equal(after.status, 0, after.stdout);
  assert.match(after.stdout, /Summary: 0 FAIL, 0 WARN/);
});

test("init rejects outside and dangling symlinks for both destinations", { skip: process.platform === "win32" }, () => {
  const outside = path.join(tempDir(), "outside.md");
  write(outside, "untouched\n");
  for (const name of ["AGENTS.md", "HANDOFF.md"]) {
    for (const [target, reason] of [[outside, /outside target directory/], [`${outside}.missing`, /dangling symlink/]]) {
      const root = tempDir();
      fs.symlinkSync(target, path.join(root, name));
      for (const flags of [[], ["--dry-run"]]) {
        const result = runCli(["init", root, "--force", ...flags]);
        assert.equal(result.status, 1, result.stderr);
        assert.match(result.stderr, reason);
        assert.deepEqual(fs.readdirSync(root), [name]);
        assert.equal(fs.readlinkSync(path.join(root, name)), target);
      }
    }
  }
  assert.equal(read(outside), "untouched\n");
  assert.equal(fs.existsSync(`${outside}.missing`), false);
});

test("init preserves a repository-local AGENTS.md symlink and appends to its target", { skip: process.platform === "win32" }, () => {
  const root = tempDir();
  const target = path.join(root, "CLAUDE.md");
  write(target, "# Claude\n");
  fs.symlinkSync("CLAUDE.md", path.join(root, "AGENTS.md"));
  assert.equal(runCli(["init", root, "--dry-run"]).status, 0);
  assert.equal(read(target), "# Claude\n");
  assert.equal(runCli(["init", root]).status, 0);
  assert.equal(fs.readlinkSync(path.join(root, "AGENTS.md")), "CLAUDE.md");
  assert.match(read(target), /^# Claude\n\n<!-- shiftgate:handoff -->/);
});

function assertRefusedDestination(root) {
  for (const flags of [[], ["--dry-run"]]) {
    const result = runCli(["init", root, "--force", ...flags]);
    assert.equal(result.status, 1, result.error?.message ?? result.stderr);
    assert.match(result.stderr, /not a regular file/);
    assert.deepEqual(fs.readdirSync(root), ["AGENTS.md"]);
  }
}

test("init refuses a directory destination before writing", () => {
  const root = tempDir();
  fs.mkdirSync(path.join(root, "AGENTS.md"));
  assertRefusedDestination(root);
});

test("init refuses a FIFO destination without blocking", { skip: process.platform === "win32" }, () => {
  const root = tempDir();
  const fifo = spawnSync("mkfifo", [path.join(root, "AGENTS.md")], { encoding: "utf8" });
  assert.equal(fifo.status, 0, fifo.stderr);
  assertRefusedDestination(root);
});

test("init refuses UTF-16 and UTF-32 BOMs before writing", () => {
  for (const bom of ["fffe", "feff", "fffe0000", "0000feff"]) {
    const root = tempDir();
    const agents = path.join(root, "AGENTS.md");
    const bytes = Buffer.from(`${bom}2320`, "hex");
    write(agents, bytes);
    for (const flags of [[], ["--dry-run"]]) {
      const result = runCli(["init", root, ...flags]);
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stderr, /UTF-16 or UTF-32 BOM/);
      assert.deepEqual(fs.readdirSync(root), ["AGENTS.md"]);
      assert.deepEqual(fs.readFileSync(agents), bytes);
    }
  }
});

test("init preserves invalid UTF-8 bytes and detects CRLF from bytes", () => {
  const root = tempDir();
  const agents = path.join(root, "AGENTS.md");
  const before = Buffer.from([0x23, 0x0a, 0x80, 0xff, 0x0d, 0x0a]);
  write(agents, before);
  const result = runCli(["init", root]);
  assert.equal(result.status, 0, result.stderr);
  const bytes = fs.readFileSync(agents);
  assert.deepEqual(bytes.subarray(0, before.length), before);
  assert.match(bytes.subarray(before.length).toString(), /^\r\n<!-- shiftgate:handoff -->\r\n/);
});

test("init rolls back a newly created HANDOFF.md when AGENTS.md writing fails", (t) => {
  const root = tempDir();
  const handoff = path.join(root, "HANDOFF.md");
  const agents = path.join(root, "AGENTS.md");
  const writeFile = fs.writeFileSync;
  t.mock.method(fs, "writeFileSync", (file, ...args) => {
    if (file === agents) {
      assert.equal(fs.existsSync(handoff), true);
      throw new Error("injected AGENTS.md write failure");
    }
    return writeFile(file, ...args);
  });

  const result = runInit({ targetDir: root });
  assert.equal(result.exitCode, 1);
  assert.match(result.stderr, /injected AGENTS\.md write failure/);
  assert.deepEqual(fs.readdirSync(root), []);
});

test("init exclusively creates HANDOFF.md and leaves an intervening file intact", (t) => {
  const root = tempDir();
  const handoff = path.join(root, "HANDOFF.md");
  const open = fs.openSync;
  t.mock.method(fs, "openSync", (file, flags, ...args) => {
    if (file === handoff && flags === "wx") {
      write(file, "intervening file\n");
    }
    return open(file, flags, ...args);
  });

  const result = runInit({ targetDir: root });
  assert.equal(result.exitCode, 1);
  assert.match(result.stderr, /EEXIST/);
  assert.deepEqual(fs.readdirSync(root), ["HANDOFF.md"]);
  assert.equal(read(handoff), "intervening file\n");
});
