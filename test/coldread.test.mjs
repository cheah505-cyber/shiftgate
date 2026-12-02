import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { FORM_ONLY_LINE } from "../lib/coldread.mjs";

const BIN = path.resolve(import.meta.dirname, "..", "bin", "shiftgate.mjs");
const tempDirs = [];
const FAKE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), "shiftgate-home-"));
tempDirs.push(FAKE_HOME);

function tempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "shiftgate-coldread-"));
  tempDirs.push(dir);
  return dir;
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function runCli(args, cwd = os.tmpdir()) {
  return spawnSync(process.execPath, [BIN, ...args], {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      NO_COLOR: "1",
      HOME: FAKE_HOME,
      XDG_CONFIG_HOME: path.join(FAKE_HOME, ".config"),
    },
  });
}

function handoff() {
  return [
    "---",
    'status: "PAUSED"',
    `updated_at: "${new Date().toISOString()}"`,
    'work_unit_id: "SG-001-FIXTURE"',
    'next_action: "Write the next action now"',
    'acceptance: "Check passes with zero failures"',
    'last_verified_command: "node --test"',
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
    "1. Do the next action.",
    "",
    "## 3. Recovery commands",
    "",
    "```bash",
    "cd .",
    "node --test",
    "```",
    "",
  ].join("\n");
}

function fixtureAnswer() {
  return [
    "Status: PAUSED (HANDOFF.md:1).",
    "Work unit: SG-001-FIXTURE (HANDOFF.md:3).",
    "Next action: Write the next action now (HANDOFF.md:4).",
    "Acceptance: Check passes with zero failures (HANDOFF.md:5).",
    "Verified with node --test (HANDOFF.md:6).",
    "",
    "| Left | Right |",
    "|---|---|",
    "| claim | contradiction |",
    "",
  ].join("\n");
}

function scoreFixture(answerText) {
  const root = tempDir();
  write(path.join(root, "HANDOFF.md"), handoff());
  const answerPath = path.join(root, "answer.md");
  write(answerPath, answerText);
  return { root, answerPath, result: runCli(["coldread", "score", answerPath, root]) };
}

function statusOf(stdout, id) {
  const line = stdout.split(/\r?\n/).find((item) => item.includes(`] ${id} `));
  return line ? line.slice(1, line.indexOf("]")) : null;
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

after(() => {
  for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true });
});

test("coldread prints the repo root, read order, and all five questions", () => {
  const root = tempDir();
  const result = runCli(["coldread", root]);

  assert.equal(result.status, 0);
  assert.ok(result.stdout.includes(root));
  assert.match(result.stdout, /AGENTS\.md -> INDEX\.md \(if present\) -> HANDOFF\.md/);
  assert.match(result.stdout, /Read only the files that exist/);
  for (const name of ["AGENTS.md", "INDEX.md", "HANDOFF.md"]) {
    assert.ok(result.stdout.includes(name), name);
  }
  for (let number = 1; number <= 5; number += 1) {
    assert.ok(result.stdout.includes(`${number}. `), `question ${number}`);
  }
  assert.match(result.stdout.trimEnd().split("\n").pop(), /does not run an agent/);
});

test("coldread score passes a faithful answer on all 7 criteria", () => {
  const { result } = scoreFixture(fixtureAnswer());

  assert.equal(result.status, 0, result.stdout + result.stderr);
  for (const id of [
    "CITES_STATUS",
    "CITES_WORK_UNIT",
    "CITES_NEXT_ACTION",
    "CITES_ACCEPTANCE",
    "CITES_VERIFY_COMMAND",
    "HAS_FILE_LINE_EVIDENCE",
    "HAS_CONTRADICTION_TABLE",
  ]) {
    assert.equal(statusOf(result.stdout, id), "PASS", id);
  }
  assert.equal(result.stdout.trimEnd().split("\n").pop(), FORM_ONLY_LINE);
});

test("coldread score fails a missing status and a wrong work unit", () => {
  const root = tempDir();
  write(path.join(root, "HANDOFF.md"), handoff());
  const answerPath = path.join(root, "answer.md");

  write(answerPath, fixtureAnswer().replace("PAUSED", "ACTIVE"));
  let result = runCli(["coldread", "score", answerPath, root]);
  assert.equal(result.status, 1);
  assert.equal(statusOf(result.stdout, "CITES_STATUS"), "FAIL");
  assert.equal(result.stdout.trimEnd().split("\n").pop(), FORM_ONLY_LINE);

  write(answerPath, fixtureAnswer().replace("SG-001-FIXTURE", "SG-999"));
  result = runCli(["coldread", "score", answerPath, root]);
  assert.equal(result.status, 1);
  assert.equal(statusOf(result.stdout, "CITES_WORK_UNIT"), "FAIL");
});

test("coldread score fails an answer without file:line evidence", () => {
  const answer = fixtureAnswer().replace(/ \(HANDOFF\.md:\d+\)/g, "");
  const { result } = scoreFixture(answer);

  assert.equal(result.status, 1);
  assert.equal(statusOf(result.stdout, "HAS_FILE_LINE_EVIDENCE"), "FAIL");
});

test("coldread score leaves WARN-only answers at exit 0", () => {
  const answer = [
    "Status: PAUSED (HANDOFF.md:1).",
    "Work unit: SG-001-FIXTURE (HANDOFF.md:3).",
    "Verified with node --test (HANDOFF.md:6).",
    "",
  ].join("\n");
  const { result } = scoreFixture(answer);

  assert.equal(result.status, 0);
  assert.equal(statusOf(result.stdout, "CITES_NEXT_ACTION"), "WARN");
  assert.equal(statusOf(result.stdout, "CITES_ACCEPTANCE"), "WARN");
  assert.equal(statusOf(result.stdout, "HAS_CONTRADICTION_TABLE"), "WARN");
});

test("coldread score leaves every file in the target directory unchanged", () => {
  const root = tempDir();
  write(path.join(root, "HANDOFF.md"), handoff());
  const answerPath = path.join(root, "answer.md");
  write(answerPath, fixtureAnswer());
  const before = hashTree(root);

  assert.equal(runCli(["coldread", "score", answerPath, root]).status, 0);
  assert.deepEqual(hashTree(root), before);
});

test("coldread score rejects a missing answer file with exit 2", () => {
  const root = tempDir();
  write(path.join(root, "HANDOFF.md"), handoff());
  const result = runCli([
    "coldread",
    "score",
    path.join(root, "missing-answer.md"),
    root,
  ]);
  assert.equal(result.status, 2);
});
