#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  ConfigError,
  RULE_IDS,
  VERSION,
  loadConfig,
} from "../lib/config.mjs";
import { exitCodeFor, runDoctor } from "../lib/doctor.mjs";
import { renderJson, renderTerminal } from "../lib/format.mjs";
import { findRepoRoot, resolveGitExcludesFile } from "../lib/utils/git.mjs";
import { runInit } from "../lib/init.mjs";
import {
  CheckConfigError,
  exitCodeForCheck,
  loadCheckDisabled,
  renderCheckTerminal,
  runCheck,
} from "../lib/check.mjs";
import {
  buildColdreadPrompt,
  renderScore,
  scoreAnswer,
} from "../lib/coldread.mjs";
import { readText } from "../lib/handoff.mjs";

const USAGE = `Usage:
  shiftgate doctor [targetDir] [options]
  shiftgate init [dir] [--dry-run] [--force]
  shiftgate check [dir] [--json] [--strict]
  shiftgate coldread [dir]
  shiftgate coldread score <answer.md> [dir]
  shiftgate --help | -h
  shiftgate --version | -v

Doctor options:
  --json          Emit a single JSON document
  --no-host       Skip host-scoped rules (SG-DOC-01, SG-DOC-02, SG-DOC-04)
  --no-repo       Skip repo-scoped rules (SG-DOC-03, SG-DOC-05, SG-DOC-06)
  --strict        Treat WARN findings as failures
  --config <path> Explicit .shiftgate.json path
  --rule <id>     Run only the specified rule (repeatable)

Init options:
  --dry-run       Print what would be written; write nothing
  --force         Overwrite an existing HANDOFF.md

Global:
  --help, -h      Show this help
  --version, -v   Show version
`;

function usageError(message) {
  process.stderr.write(`shiftgate: ${message}\n`);
  return 2;
}

function rejectedFlag(values, names) {
  return names.find((name) => {
    const value = values[name];
    return Array.isArray(value) ? value.length > 0 : Boolean(value);
  });
}

function resolveTarget(positional) {
  const targetDir = path.resolve(positional ?? process.cwd());
  let stat;
  try {
    stat = fs.statSync(targetDir);
  } catch {
    stat = null;
  }
  if (!stat || !stat.isDirectory()) return null;
  return targetDir;
}

function runDoctorCommand(args, values) {
  const rejected = rejectedFlag(values, ["force", "dry-run"]);
  if (rejected) return usageError(`unknown option for doctor: --${rejected}`);
  if (args.length > 1) return usageError("too many positional arguments");
  if (values["no-host"] && values["no-repo"]) {
    return usageError("--no-host and --no-repo cannot be combined");
  }

  const targetDir = resolveTarget(args[0]);
  if (!targetDir) {
    return usageError(
      `target directory does not exist: ${path.resolve(args[0] ?? process.cwd())}`,
    );
  }

  const ruleIds = values.rule ?? [];
  for (const ruleId of ruleIds) {
    if (!RULE_IDS.includes(ruleId)) {
      return usageError(`unknown rule id: ${ruleId}`);
    }
  }

  const repoRoot = findRepoRoot(targetDir) ?? targetDir;

  let config;
  try {
    config = loadConfig({
      targetDir,
      repoRoot,
      configPath: values.config,
    });
  } catch (error) {
    if (error instanceof ConfigError) return usageError(error.message);
    throw error;
  }

  const homeDir = os.homedir();
  const ctx = {
    homeDir,
    targetDir,
    repoRoot,
    config,
    gitExcludesFile: values["no-host"] ? null : resolveGitExcludesFile(homeDir),
  };

  const report = runDoctor(ctx, {
    host: !values["no-host"],
    repo: !values["no-repo"],
    strict: values.strict,
    ruleIds,
  });

  const exitCode = exitCodeFor(report);
  if (values.json) process.stdout.write(renderJson(report));
  else process.stdout.write(renderTerminal(report, exitCode));

  return exitCode;
}

function runInitCommand(args, values) {
  const rejected = rejectedFlag(values, [
    "json",
    "no-host",
    "no-repo",
    "strict",
    "config",
    "rule",
  ]);
  if (rejected) return usageError(`unknown option for init: --${rejected}`);
  if (args.length > 1) return usageError("too many positional arguments");

  const targetDir = resolveTarget(args[0]);
  if (!targetDir) {
    return usageError(
      `target directory does not exist: ${path.resolve(args[0] ?? process.cwd())}`,
    );
  }

  const outcome = runInit({
    targetDir: findRepoRoot(targetDir) ?? targetDir,
    dryRun: values["dry-run"],
    force: values.force,
  });
  if (outcome.stdout) process.stdout.write(outcome.stdout);
  if (outcome.stderr) process.stderr.write(outcome.stderr);
  return outcome.exitCode;
}

function runCheckCommand(args, values) {
  const rejected = rejectedFlag(values, [
    "force",
    "dry-run",
    "no-host",
    "no-repo",
    "config",
    "rule",
  ]);
  if (rejected) return usageError(`unknown option for check: --${rejected}`);
  if (args.length > 1) return usageError("too many positional arguments");

  const targetDir = resolveTarget(args[0]);
  if (!targetDir) {
    return usageError(
      `target directory does not exist: ${path.resolve(args[0] ?? process.cwd())}`,
    );
  }

  const repoRoot = findRepoRoot(targetDir) ?? targetDir;
  let disabled;
  try {
    disabled = loadCheckDisabled(repoRoot);
  } catch (error) {
    if (error instanceof CheckConfigError) return usageError(error.message);
    throw error;
  }

  const report = runCheck(
    { targetDir, repoRoot },
    { strict: values.strict, disabled },
  );
  const exitCode = exitCodeForCheck(report);

  if (values.json) process.stdout.write(renderJson(report));
  else process.stdout.write(renderCheckTerminal(report, exitCode));

  return exitCode;
}

function runColdreadCommand(args, values) {
  const rejected = rejectedFlag(values, [
    "force",
    "dry-run",
    "json",
    "no-host",
    "no-repo",
    "strict",
    "config",
    "rule",
  ]);
  if (rejected) return usageError(`unknown option for coldread: --${rejected}`);

  if (args[0] === "score") {
    if (args.length < 2) {
      return usageError("coldread score requires <answer.md>");
    }
    if (args.length > 3) return usageError("too many positional arguments");

    const answerPath = path.resolve(args[1]);
    const targetDir = resolveTarget(args[2]);
    if (!targetDir) {
      return usageError(
        `target directory does not exist: ${path.resolve(args[2] ?? process.cwd())}`,
      );
    }
    const repoRoot = findRepoRoot(targetDir) ?? targetDir;

    const answerText = readText(answerPath);
    if (answerText === null) {
      return usageError(`cannot read answer file: ${answerPath}`);
    }
    const handoffText = readText(path.join(repoRoot, "HANDOFF.md"));
    if (handoffText === null) {
      return usageError(`HANDOFF.md not found in: ${repoRoot}`);
    }

    const score = scoreAnswer({ answerText, handoffText });
    process.stdout.write(renderScore(score));
    return score.exitCode;
  }

  if (args.length > 1) return usageError("too many positional arguments");

  const targetDir = resolveTarget(args[0]);
  if (!targetDir) {
    return usageError(
      `target directory does not exist: ${path.resolve(args[0] ?? process.cwd())}`,
    );
  }
  const repoRoot = findRepoRoot(targetDir) ?? targetDir;
  process.stdout.write(buildColdreadPrompt(repoRoot));
  return 0;
}

function main() {
  let parsed;
  try {
    parsed = parseArgs({
      args: process.argv.slice(2),
      options: {
        json: { type: "boolean", default: false },
        "no-host": { type: "boolean", default: false },
        "no-repo": { type: "boolean", default: false },
        strict: { type: "boolean", default: false },
        config: { type: "string" },
        rule: { type: "string", multiple: true },
        force: { type: "boolean", default: false },
        "dry-run": { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
        version: { type: "boolean", short: "v", default: false },
      },
      strict: true,
      allowPositionals: true,
    });
  } catch (error) {
    return usageError(error.message);
  }

  const { values, positionals } = parsed;

  if (values.help) {
    process.stdout.write(USAGE);
    return 0;
  }
  if (values.version) {
    process.stdout.write(`shiftgate ${VERSION}\n`);
    return 0;
  }

  if (positionals.length === 0) {
    return usageError("missing subcommand (expected: doctor, init, check, coldread)");
  }

  const [command, ...args] = positionals;
  if (command === "doctor") return runDoctorCommand(args, values);
  if (command === "init") return runInitCommand(args, values);
  if (command === "check") return runCheckCommand(args, values);
  if (command === "coldread") return runColdreadCommand(args, values);
  return usageError(`unknown subcommand: ${command}`);
}

process.exitCode = main();
