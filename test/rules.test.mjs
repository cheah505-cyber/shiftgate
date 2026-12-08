import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { defaultConfig, mergeConfig } from "../lib/config.mjs";
import { resolveGitExcludesFile } from "../lib/utils/git.mjs";
import * as doc01 from "../lib/rules/doc01-l0.mjs";
import * as doc02 from "../lib/rules/doc02-skills.mjs";
import * as doc03 from "../lib/rules/doc03-bubbling.mjs";
import * as doc04 from "../lib/rules/doc04-memory.mjs";
import * as doc05 from "../lib/rules/doc05-runtime.mjs";
import * as doc06 from "../lib/rules/doc06-bloat.mjs";

const tempDirs = [];

function tempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "shiftgate-rule-"));
  tempDirs.push(dir);
  return dir;
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function mkdir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function makeCtx(homeDir, repoRoot, config = defaultConfig(), gitExcludesFile = null) {
  return {
    homeDir,
    targetDir: repoRoot,
    repoRoot,
    config,
    gitExcludesFile,
  };
}

function codesOf(findings) {
  return new Set(findings.map((item) => item.code));
}

after(() => {
  for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true });
});

test("SG-DOC-01 true positives: path leak, sibling leak, missing guard, oversized", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(home, "Projects", "proj");
  const sibling = path.join(home, "Projects", "siblingrepo");
  mkdir(repoRoot);
  write(path.join(sibling, ".git", "HEAD"), "ref: refs/heads/main\n");

  const lines = [];
  for (let index = 0; index < 18; index += 1) lines.push(`generic line ${index}`);
  lines.push("Leaked path ~/Projects/foo in global rules");
  lines.push("Mentions siblingrepo in passing");
  write(path.join(home, ".claude", "CLAUDE.md"), lines.join("\n"));

  const oversized = [];
  for (let index = 0; index < 201; index += 1) {
    oversized.push(`source of truth guard line ${index}`);
  }
  write(path.join(home, ".gemini", "GEMINI.md"), oversized.join("\n"));

  const findings = doc01.run(makeCtx(home, repoRoot));
  const codes = codesOf(findings);

  assert.ok(codes.has("l0-project-path-leak"));
  assert.ok(codes.has("l0-sibling-repo-leak"));
  assert.ok(codes.has("l0-missing-source-of-truth-rule"));
  assert.ok(codes.has("l0-oversized"));
  assert.ok(findings.every((item) => item.severity === "WARN"));
});

test("SG-DOC-01 zero false positives: guard, tiny pointer, allowlisted pattern", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(home, "Projects", "proj");
  mkdir(repoRoot);

  const clean = ["磁盘为事实源：仓内文件是唯一事实源。"];
  for (let index = 0; index < 21; index += 1) clean.push(`generic rule ${index}`);
  write(path.join(home, ".zcode", "AGENTS.md"), clean.join("\n"));
  write(path.join(home, ".qwen", "QWEN.md"), "@RTK.md\n");
  write(path.join(home, ".claude", "CLAUDE.md"), "See ~/Projects/foo for an example.\n");

  const config = defaultConfig();
  config.rules["SG-DOC-01"].allowlistPatterns = ["~/Projects/foo"];

  const findings = doc01.run(makeCtx(home, repoRoot, config));
  assert.equal(findings.length, 0);
});

test("SG-DOC-02 true positives: duplicate symlink, broken symlink, stray scripts, repo cue", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(home, "Projects", "proj");
  mkdir(repoRoot);

  const shared = path.join(home, ".agents", "skills");
  write(path.join(shared, "x", "SKILL.md"), "# x\nGeneric helper.\n");
  write(path.join(shared, "rtk", "SKILL.md"), "# rtk\nfor RTK CLI tool\n");

  const zcodeSkills = path.join(home, ".zcode", "skills");
  mkdir(zcodeSkills);
  fs.symlinkSync(path.join(shared, "x"), path.join(zcodeSkills, "x"));
  fs.symlinkSync(path.join(home, "missing-target"), path.join(zcodeSkills, "broken"));
  write(path.join(zcodeSkills, "hooks", "run.sh"), "#!/bin/sh\n");

  const findings = doc02.run(makeCtx(home, repoRoot));
  const codes = codesOf(findings);

  assert.ok(codes.has("broken-skill-symlink"));
  assert.ok(codes.has("duplicate-skill-symlink"));
  assert.ok(codes.has("non-skill-script-dir"));
  assert.ok(codes.has("repo-scoped-skill-leak"));
  assert.ok(findings.every((item) => item.severity === "WARN"));
});

test("SG-DOC-02 zero false positives: claude symlink, clean skill, allowlisted skill", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(home, "Projects", "proj");
  mkdir(repoRoot);

  const shared = path.join(home, ".agents", "skills");
  write(path.join(shared, "x", "SKILL.md"), "# x\nGeneric helper.\n");
  write(path.join(shared, "clean", "SKILL.md"), "# clean\nA generic skill.\n");
  write(path.join(shared, "allowed", "SKILL.md"), "# allowed\nfor RTK CLI tool\n");

  const claudeSkills = path.join(home, ".claude", "skills");
  mkdir(claudeSkills);
  fs.symlinkSync(path.join(shared, "x"), path.join(claudeSkills, "x"));

  const config = defaultConfig();
  config.rules["SG-DOC-02"].allowlistSkills = ["allowed"];

  const findings = doc02.run(makeCtx(home, repoRoot, config));
  assert.equal(findings.length, 0);
});

test("SG-DOC-03 true positives: parent bubbling and dual entry conflict", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(home, "Projects", "child");
  write(path.join(repoRoot, ".git", "HEAD"), "ref: refs/heads/main\n");

  write(path.join(home, "Projects", "AGENTS.md"), "# parent workspace\n");
  write(path.join(repoRoot, "AGENTS.md"), "# repo instructions\n");
  write(path.join(repoRoot, "CLAUDE.md"), "# claude\nSubstantive guidance.\n");

  const findings = doc03.run(makeCtx(home, repoRoot));
  const codes = codesOf(findings);

  assert.ok(codes.has("parent-instruction-bubbling"));
  assert.ok(codes.has("dual-entry-conflict"));
  assert.ok(findings.every((item) => item.severity === "WARN"));
});

test("SG-DOC-03 intentionally shared parent instruction is reported as a signal, not a defect", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(home, "Projects", "shared");
  write(path.join(repoRoot, ".git", "HEAD"), "ref: refs/heads/main\n");
  write(path.join(home, "Projects", "AGENTS.md"), "# shared workspace rules\n");
  const findings = doc03.run(makeCtx(home, repoRoot));
  const parent = findings.find(
    (item) => item.code === "parent-instruction-bubbling",
  );
  assert.ok(parent);
  assert.equal(parent.severity, "WARN");
  assert.match(parent.hint, /intentionally shared/i);
  assert.match(parent.hint, /actually loads? it/i);
  assert.match(parent.hint, /do not move it as a generic fix/i);
});
test("SG-DOC-03 parent finding states that file existence does not confirm loading", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(home, "Projects", "unconfirmed");
  write(path.join(repoRoot, ".git", "HEAD"), "ref: refs/heads/main\n");
  write(path.join(home, "Projects", "AGENTS.md"), "# parent workspace\n");
  const findings = doc03.run(makeCtx(home, repoRoot));
  const parent = findings.find(
    (item) => item.code === "parent-instruction-bubbling",
  );
  assert.ok(parent);
  assert.match(parent.message, /does not confirm that any agent loaded it/i);
  assert.doesNotMatch(parent.message, /Claude Code|OpenCode|Gemini CLI|Codex/);
  assert.doesNotMatch(parent.message, /bubbles past the git root/i);
});
test("SG-DOC-03 zero false positives: clean ancestors and thin CLAUDE pointer", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(home, "Projects", "clean");
  write(path.join(repoRoot, ".git", "HEAD"), "ref: refs/heads/main\n");

  write(path.join(repoRoot, "AGENTS.md"), "# repo instructions\n");
  write(path.join(repoRoot, "CLAUDE.md"), "@AGENTS.md\n");

  const findings = doc03.run(makeCtx(home, repoRoot));
  assert.equal(findings.length, 0);
});

test("SG-DOC-03 accepts a thin pointer in either direction", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(home, "Projects", "reverse");
  write(path.join(repoRoot, ".git", "HEAD"), "ref: refs/heads/main\n");

  write(path.join(repoRoot, "AGENTS.md"), "@CLAUDE.md\n");
  write(
    path.join(repoRoot, "CLAUDE.md"),
    Array.from({ length: 10 }, (_, i) => `maintainer rule ${i}`).join("\n"),
  );

  assert.equal(doc03.run(makeCtx(home, repoRoot)).length, 0);
});

test("SG-DOC-03 ignores a machine-generated stub beside a maintained file", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(home, "Projects", "generated");
  write(path.join(repoRoot, ".git", "HEAD"), "ref: refs/heads/main\n");

  write(
    path.join(repoRoot, "AGENTS.md"),
    [
      "<!-- BEGIN:nextjs-agent-rules -->",
      "## This is NOT the Next.js you know",
      "Read the guide in node_modules/next/dist/docs/ before writing code.",
      "<!-- END:nextjs-agent-rules -->",
    ].join("\n"),
  );
  write(
    path.join(repoRoot, "CLAUDE.md"),
    Array.from({ length: 10 }, (_, i) => `project fact ${i}`).join("\n"),
  );

  assert.equal(doc03.run(makeCtx(home, repoRoot)).length, 0);
});

test("SG-DOC-03 symlinks: AGENTS alias accepted, independent target conflicts", () => {
  const root = tempDir();
  const home = path.join(root, "home");

  const aliasRepo = path.join(home, "Projects", "alias");
  write(path.join(aliasRepo, ".git", "HEAD"), "ref: refs/heads/main\n");
  write(path.join(aliasRepo, "AGENTS.md"), "# repo instructions\n");
  fs.symlinkSync(
    path.join(aliasRepo, "AGENTS.md"),
    path.join(aliasRepo, "CLAUDE.md"),
  );
  assert.equal(doc03.run(makeCtx(home, aliasRepo)).length, 0);

  const conflictRepo = path.join(home, "Projects", "conflict");
  write(path.join(conflictRepo, ".git", "HEAD"), "ref: refs/heads/main\n");
  write(path.join(conflictRepo, "AGENTS.md"), "# repo instructions\n");
  const independent = [];
  for (let index = 0; index < 10; index += 1) {
    independent.push(`independent line ${index}`);
  }
  write(path.join(conflictRepo, "independent.md"), independent.join("\n"));
  fs.symlinkSync(
    path.join(conflictRepo, "independent.md"),
    path.join(conflictRepo, "CLAUDE.md"),
  );

  const conflicts = doc03.run(makeCtx(home, conflictRepo));
  assert.ok(conflicts.some((item) => item.code === "dual-entry-conflict"));
});

test("SG-DOC-02 external skill symlink is still scanned for repo-scoped cues", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(home, "Projects", "proj");
  mkdir(repoRoot);

  const external = path.join(root, "external-skill");
  write(path.join(external, "SKILL.md"), "# external\nfor RTK CLI tool\n");

  const zcodeSkills = path.join(home, ".zcode", "skills");
  mkdir(zcodeSkills);
  fs.symlinkSync(external, path.join(zcodeSkills, "ext"));

  const findings = doc02.run(makeCtx(home, repoRoot));
  assert.ok(
    findings.some(
      (item) =>
        item.code === "repo-scoped-skill-leak" &&
        item.path.endsWith(path.join("ext", "SKILL.md")),
    ),
  );
  assert.ok(!findings.some((item) => item.code === "duplicate-skill-symlink"));
});

test("SG-DOC-04 true positives: codex memory, serena files, unscoped MCP, missing ignore", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(home, "Projects", "proj");
  mkdir(repoRoot);

  write(path.join(home, ".codex", "config.toml"), "[features]\nmemories = true\n");
  write(path.join(home, ".serena", "memories", "global", "note.md"), "note\n");
  write(
    path.join(home, ".claude", "settings.json"),
    JSON.stringify({
      mcpServers: {
        memory: {
          command: "npx",
          args: ["-y", "@modelcontextprotocol/server-memory"],
        },
      },
    }),
  );

  const gitExcludesFile = path.join(home, "missing-ignore");
  const findings = doc04.run(makeCtx(home, repoRoot, defaultConfig(), gitExcludesFile));
  const codes = codesOf(findings);

  assert.ok(codes.has("codex-global-memory-enabled"));
  assert.ok(codes.has("serena-global-memory-populated"));
  assert.ok(codes.has("unscoped-mcp-memory-server"));
  assert.ok(codes.has("missing-global-gitignore"));

  assert.equal(
    findings.find((item) => item.code === "missing-global-gitignore").severity,
    "WARN",
  );
  assert.equal(
    findings.find((item) => item.code === "codex-global-memory-enabled").severity,
    "FAIL",
  );
});

test("SG-DOC-04 zero false positives: disabled memories, scoped MCP, valid ignore, bak skipped", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(home, "Projects", "proj");
  mkdir(repoRoot);

  write(path.join(home, ".codex", "config.toml"), "[features]\nmemories = false\n");
  write(
    path.join(home, ".claude", "settings.json"),
    JSON.stringify({
      mcpServers: {
        memory: {
          command: "npx",
          args: ["-y", "@modelcontextprotocol/server-memory"],
          env: { MEMORY_FILE_PATH: "/tmp/scoped-memory.json" },
        },
      },
    }),
  );
  write(
    path.join(home, ".claude", "settings.json.bak"),
    JSON.stringify({
      mcpServers: {
        memory: { command: "npx", args: ["-y", "@modelcontextprotocol/server-memory"] },
      },
    }),
  );

  const ignoreFile = path.join(home, ".config", "git", "ignore");
  write(ignoreFile, "*.local.md\n.serena/\n");

  const findings = doc04.run(makeCtx(home, repoRoot, defaultConfig(), ignoreFile));
  assert.equal(findings.length, 0);
});

test("SG-DOC-04 incomplete global gitignore is a WARN", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(home, "Projects", "proj");
  mkdir(repoRoot);

  const ignoreFile = path.join(home, ".config", "git", "ignore");
  write(ignoreFile, "*.local.md\n");

  const findings = doc04.run(makeCtx(home, repoRoot, defaultConfig(), ignoreFile));
  assert.equal(findings.length, 1);
  assert.equal(findings[0].code, "incomplete-global-gitignore");
  assert.equal(findings[0].severity, "WARN");
});

const bunApi = "Bun.serve();"; // shiftgate-ignore SG-DOC-05
const bunImport = 'import { Database } from "bun:sqlite";'; // shiftgate-ignore SG-DOC-05
const bunShebang = "#!/usr/bin/env bun"; // shiftgate-ignore SG-DOC-05
const denoApi = "Deno.readTextFile();"; // shiftgate-ignore SG-DOC-05

test("SG-DOC-05 true positives: lockfiles, multi-lockfile dir, foreign runtime APIs", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(root, "repo");
  write(path.join(repoRoot, ".git", "HEAD"), "ref: refs/heads/main\n");

  write(path.join(repoRoot, "nested", "bun.lock"), "");
  write(path.join(repoRoot, ".opencode", "bun.lock"), "");
  write(path.join(repoRoot, "package-lock.json"), "{}");
  write(path.join(repoRoot, "pnpm-lock.yaml"), "");

  write(path.join(repoRoot, "src", "api.mjs"), `${bunApi}\n`);
  write(path.join(repoRoot, "src", "import.mjs"), `${bunImport}\n`);
  write(path.join(repoRoot, "tool"), `${bunShebang}\n`);
  write(path.join(repoRoot, "src", "deno.mjs"), `${denoApi}\n`);

  const findings = doc05.run(makeCtx(home, repoRoot, mergeConfig({ allowedRuntimes: ["node"] })));
  const codes = codesOf(findings);

  assert.ok(codes.has("disallowed-lockfile"));
  assert.ok(codes.has("multi-lockfile-dir"));
  assert.ok(codes.has("foreign-runtime-api"));
  assert.ok(
    findings.filter((item) => item.code === "foreign-runtime-api").length >= 4,
  );
  assert.ok(findings.every((item) => item.severity === "WARN"));
});

test("SG-DOC-05 zero false positives: comments, suppression, markdown", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(root, "repo");
  write(path.join(repoRoot, ".git", "HEAD"), "ref: refs/heads/main\n");

  const commentOnly = "// Bun.serve()"; // shiftgate-ignore SG-DOC-05
  const blockOnly = "/* Bun.serve() */"; // shiftgate-ignore SG-DOC-05
  const suppressedSame = "Bun.serve(); // shiftgate-ignore SG-DOC-05"; // shiftgate-ignore SG-DOC-05
  const suppressedPrev = "// shiftgate-ignore SG-DOC-05\nBun.serve();"; // shiftgate-ignore SG-DOC-05
  write(
    path.join(repoRoot, "src", "comments.mjs"),
    [commentOnly, blockOnly, suppressedSame, suppressedPrev].join("\n"),
  );
  write(
    path.join(repoRoot, "README.md"),
    'Bun.serve() and from "bun:sqlite" are only documentation.\n', // shiftgate-ignore SG-DOC-05
  );

  const findings = doc05.run(makeCtx(home, repoRoot));
  assert.equal(findings.length, 0);
});

test("SG-DOC-05 allowlist config: allowedRuntimes and ignorePaths", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(root, "repo");
  write(path.join(repoRoot, ".git", "HEAD"), "ref: refs/heads/main\n");

  write(path.join(repoRoot, "src", "bun.mjs"), `${bunApi}\n`);
  write(path.join(repoRoot, "ignored", "deno.mjs"), `${denoApi}\n`);

  const config = defaultConfig();
  config.allowedRuntimes = ["node", "bun"];
  config.ignorePaths = ["ignored"];

  const findings = doc05.run(makeCtx(home, repoRoot, config));
  assert.equal(findings.length, 0);
});

test("SG-DOC-05 default policy follows the runtimes a repository declares", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(root, "repo");
  write(path.join(repoRoot, ".git", "HEAD"), "ref: refs/heads/main\n");

  write(path.join(repoRoot, "package.json"), "{}\n");
  write(path.join(repoRoot, "bun.lock"), "");
  write(path.join(repoRoot, "src", "api.ts"), `${bunApi}\n`);

  assert.equal(doc05.run(makeCtx(home, repoRoot)).length, 0);
});

test("SG-DOC-05 an explicit allowedRuntimes is never completed from lockfiles", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(root, "repo");
  write(path.join(repoRoot, ".git", "HEAD"), "ref: refs/heads/main\n");

  write(path.join(repoRoot, "package.json"), "{}\n");
  write(path.join(repoRoot, "bun.lock"), "");
  write(path.join(repoRoot, "src", "api.ts"), `${bunApi}\n`);

  const findings = doc05.run(
    makeCtx(home, repoRoot, mergeConfig({ allowedRuntimes: ["node"] })),
  );
  const codes = codesOf(findings);
  assert.ok(codes.has("disallowed-lockfile"));
  assert.ok(codes.has("foreign-runtime-api"));
});

test("SG-DOC-05 skips vendored sources and repositories without a JS toolchain", () => {
  const root = tempDir();
  const home = path.join(root, "home");

  const vendoredRepo = path.join(root, "vendored");
  write(path.join(vendoredRepo, ".git", "HEAD"), "ref: refs/heads/main\n");
  write(path.join(vendoredRepo, "package.json"), "{}\n");
  write(path.join(vendoredRepo, "third_party", "lib", "x.js"), `${denoApi}\n`);
  assert.equal(doc05.run(makeCtx(home, vendoredRepo)).length, 0);

  // A Python project that ships a JavaScript bundle is not a Node-only repo.
  const pythonRepo = path.join(root, "python");
  write(path.join(pythonRepo, ".git", "HEAD"), "ref: refs/heads/main\n");
  write(path.join(pythonRepo, "pyproject.toml"), "[project]\nname = \"x\"\n");
  write(path.join(pythonRepo, "static", "js", "bundle.js"), `${denoApi}\n`);
  assert.equal(doc05.run(makeCtx(home, pythonRepo)).length, 0);

  // The same call in a repository that does declare a JS toolchain still counts.
  const nodeRepo = path.join(root, "node");
  write(path.join(nodeRepo, ".git", "HEAD"), "ref: refs/heads/main\n");
  write(path.join(nodeRepo, "package.json"), "{}\n");
  write(path.join(nodeRepo, "src", "x.js"), `${denoApi}\n`);
  assert.equal(doc05.run(makeCtx(home, nodeRepo)).length, 1);
});

test("SG-DOC-06 true positives: oversized entry, handoff, summary, critical summary", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(root, "repo");
  write(path.join(repoRoot, ".git", "HEAD"), "ref: refs/heads/main\n");

  write(path.join(repoRoot, "AGENTS.md"), Array(201).fill("entry line").join("\n"));
  write(path.join(repoRoot, "HANDOFF.md"), Array(151).fill("handoff line").join("\n"));
  write(path.join(repoRoot, "SUMMARY.md"), Array(501).fill("summary line").join("\n"));
  write(path.join(repoRoot, "PROJECT-SUMMARY.md"), "x".repeat(102401));

  const findings = doc06.run(makeCtx(home, repoRoot));
  const codes = codesOf(findings);

  assert.ok(codes.has("oversized-entry-doc"));
  assert.ok(codes.has("oversized-handoff"));
  assert.ok(codes.has("oversized-summary"));
  assert.ok(codes.has("oversized-summary-critical"));

  assert.equal(
    findings.find((item) => item.code === "oversized-summary-critical").severity,
    "FAIL",
  );
  assert.equal(
    findings.find((item) => item.code === "oversized-entry-doc").severity,
    "WARN",
  );
});

test("resolveGitExcludesFile isolates a blank custom homeDir", () => {
  const home = tempDir();
  assert.equal(resolveGitExcludesFile(home), null);
});

test("SG-DOC-06 zero false positives: files within budgets", () => {
  const root = tempDir();
  const home = path.join(root, "home");
  const repoRoot = path.join(root, "repo");
  write(path.join(repoRoot, ".git", "HEAD"), "ref: refs/heads/main\n");

  write(path.join(repoRoot, "AGENTS.md"), Array(10).fill("entry").join("\n"));
  write(path.join(repoRoot, "CLAUDE.md"), "@AGENTS.md\n");
  write(path.join(repoRoot, "HANDOFF.md"), Array(10).fill("handoff").join("\n"));
  write(path.join(repoRoot, "SUMMARY.md"), Array(10).fill("summary").join("\n"));
  write(path.join(repoRoot, "PROJECT-SUMMARY.md"), Array(10).fill("project").join("\n"));

  const findings = doc06.run(makeCtx(home, repoRoot));
  assert.equal(findings.length, 0);
});
