import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

const BIN = path.resolve(import.meta.dirname, "..", "bin", "shiftgate.mjs");
const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const FAKE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), "shiftgate-home-"));
const tempDirs = [FAKE_HOME];

function tempRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "shiftgate-cli-"));
  tempDirs.push(dir);
  fs.mkdirSync(path.join(dir, ".git"));
  fs.writeFileSync(path.join(dir, ".git", "HEAD"), "ref: refs/heads/main\n");
  return dir;
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function runCli(args, cwd, env = {}) {
  return spawnSync(process.execPath, [BIN, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1", HOME: FAKE_HOME, XDG_CONFIG_HOME: FAKE_HOME, ...env },
  });
}

after(() => {
  for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true });
});

test("CLI --help and --version exit 0", () => {
  const help = runCli(["--help"], REPO_ROOT);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /Usage:/);

  const version = runCli(["--version"], REPO_ROOT);
  assert.equal(version.status, 0);
  assert.equal(version.stdout.trim(), "shiftgate 0.2.4");
});

test("CLI usage errors exit 2", () => {
  const unknownFlag = runCli(["doctor", "--wat"], REPO_ROOT);
  assert.equal(unknownFlag.status, 2);

  const unknownSubcommand = runCli(["lint"], REPO_ROOT);
  assert.equal(unknownSubcommand.status, 2);

  const emptyScope = runCli(["doctor", "--no-host", "--no-repo"], REPO_ROOT);
  assert.equal(emptyScope.status, 2);

  const missingTarget = runCli(
    ["doctor", path.join(os.tmpdir(), "shiftgate-does-not-exist-xyz")],
    REPO_ROOT,
  );
  assert.equal(missingTarget.status, 2);

  const unknownRule = runCli(["doctor", "--rule", "SG-DOC-99"], REPO_ROOT);
  assert.equal(unknownRule.status, 2);
});

test("CLI invalid .shiftgate.json exits 2", () => {
  const repoRoot = tempRepo();
  write(path.join(repoRoot, ".shiftgate.json"), "{not json");

  const result = runCli(["doctor", "--no-host"], repoRoot);
  assert.equal(result.status, 2);
});

test("CLI rejects summaryFiles with parent-directory traversal", () => {
  const repoRoot = tempRepo();
  write(
    path.join(repoRoot, ".shiftgate.json"),
    JSON.stringify({ summaryFiles: ["../secret.md"] }),
  );

  const result = runCli(["doctor", "--no-host"], repoRoot);
  assert.equal(result.status, 2);
});

test("CLI --json emits a valid report and exits 0 on a clean repo", () => {
  const repoRoot = tempRepo();
  const result = runCli(["doctor", "--no-host", "--json"], repoRoot);
  assert.equal(result.status, 0, result.stderr);

  const report = JSON.parse(result.stdout);
  assert.equal(report.schemaVersion, "0.1");
  assert.equal(report.tool, "shiftgate");
  assert.equal(report.version, "0.2.4");
  assert.equal(report.command, "doctor");
  assert.deepEqual(report.options, { host: false, repo: true, strict: false });
  assert.equal(report.summary.status, "PASS");
  assert.equal(report.summary.fail, 0);
  assert.equal(report.summary.warn, 0);
  assert.equal(report.summary.pass, 3);
  assert.equal(report.summary.skipped, 3);
  assert.equal(report.rules.length, 6);
  assert.ok(
    report.rules
      .filter((rule) => rule.scope === "repo")
      .every((rule) => rule.status === "PASS"),
  );
  assert.ok(
    report.rules
      .filter((rule) => rule.scope === "host")
      .every((rule) => rule.status === "SKIP"),
  );
});

test("SG-DOC-05 defaults to WARN and supports strict and explicit FAIL", () => {
  const repoRoot = tempRepo();
  // Two lockfiles in one directory still reports under the default policy;
  // a lone bun.lock no longer does, because it declares bun itself.
  write(path.join(repoRoot, "bun.lock"), "");
  write(path.join(repoRoot, "package-lock.json"), "{}");

  const args = ["doctor", "--no-host", "--json"];
  const normal = runCli(args, repoRoot);
  assert.equal(normal.status, 0, normal.stderr);
  assert.equal(JSON.parse(normal.stdout).findings[0].severity, "WARN");
  const strict = runCli([...args, "--strict"], repoRoot);
  assert.equal(strict.status, 1);
  assert.equal(JSON.parse(strict.stdout).findings[0].severity, "WARN");
  write(path.join(repoRoot, ".shiftgate.json"), JSON.stringify({
    rules: { "SG-DOC-05": { severity: "FAIL" } },
  }));
  const result = runCli(args, repoRoot);
  assert.equal(result.status, 1);

  const report = JSON.parse(result.stdout);
  assert.equal(report.summary.status, "FAIL");
  assert.equal(report.summary.fail, 1);
  assert.equal(report.findings[0].ruleId, "SG-DOC-05");
  assert.equal(report.findings[0].code, "multi-lockfile-dir");
});

test("doctor --no-host skips the global Git config lookup", () => {
  const root = tempRepo();
  const trace = path.join(FAKE_HOME, "git.log");
  const env = { GIT_TRACE: trace };
  const repoOnly = runCli(["doctor", "--no-host"], root, env);
  assert.equal(repoOnly.status, 0, repoOnly.stderr);
  assert.equal(fs.existsSync(trace), false);
  runCli(["doctor"], root, env);
  assert.match(fs.readFileSync(trace, "utf8"), /git config --global --get core\.excludesFile/);
});

test("CLI --strict elevates WARN to exit 1", () => {
  const repoRoot = tempRepo();
  write(path.join(repoRoot, "AGENTS.md"), Array(201).fill("entry line").join("\n"));

  const normal = runCli(["doctor", "--no-host", "--json"], repoRoot);
  assert.equal(normal.status, 0);
  assert.equal(JSON.parse(normal.stdout).summary.status, "WARN");

  const strict = runCli(["doctor", "--no-host", "--strict", "--json"], repoRoot);
  assert.equal(strict.status, 1);
  const report = JSON.parse(strict.stdout);
  assert.equal(report.summary.status, "FAIL");
  assert.equal(report.summary.warn, 1);
});

test("CLI --rule filters to one rule", () => {
  const repoRoot = tempRepo();
  write(path.join(repoRoot, "bun.lock"), "");

  const result = runCli(
    ["doctor", "--no-host", "--rule", "SG-DOC-06", "--json"],
    repoRoot,
  );
  assert.equal(result.status, 0);

  const report = JSON.parse(result.stdout);
  const statuses = Object.fromEntries(report.rules.map((rule) => [rule.id, rule.status]));
  assert.equal(statuses["SG-DOC-06"], "PASS");
  assert.equal(statuses["SG-DOC-05"], "SKIP");
});

test("CLI --no-host surfaces a large summary as SG-DOC-06 critical FAIL", () => {
  const repoRoot = tempRepo();
  write(path.join(repoRoot, "项目摘要.md"), "x".repeat(187700));

  const result = runCli(["doctor", "--no-host", "--json"], repoRoot);
  assert.equal(result.status, 1);

  const report = JSON.parse(result.stdout);
  const finding = report.findings.find(
    (item) =>
      item.ruleId === "SG-DOC-06" &&
      item.code === "oversized-summary-critical",
  );
  assert.ok(finding);
  assert.equal(finding.severity, "FAIL");
  assert.equal(report.summary.status, "FAIL");
});

test("dogfood: SG-DOC-05 has zero false positives and SG-DOC-03 surfaces the parent file", () => {
  const result = runCli(["doctor", "--no-host", "--json"], REPO_ROOT);
  assert.equal(result.status, 0, result.stderr);

  const report = JSON.parse(result.stdout);
  assert.equal(
    report.findings.filter((item) => item.ruleId === "SG-DOC-05").length,
    0,
  );
  assert.ok(
    report.rules
      .filter((rule) => rule.id === "SG-DOC-05" || rule.id === "SG-DOC-06")
      .every((rule) => rule.status === "PASS"),
  );

  const parentAgents = path.join(path.dirname(REPO_ROOT), "AGENTS.md");
  if (fs.existsSync(parentAgents)) {
    assert.ok(
      report.findings.some(
        (item) =>
          item.ruleId === "SG-DOC-03" &&
          item.code === "parent-instruction-bubbling" &&
          item.path === parentAgents,
      ),
    );
  }
});
