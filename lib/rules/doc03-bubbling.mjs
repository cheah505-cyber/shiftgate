import path from "node:path";
import {
  lstatSafe,
  nonEmptyLineCount,
  readTextFile,
  realpathSafe,
  statSafe,
} from "../utils/fs.mjs";

export const id = "SG-DOC-03";
export const scope = "repo";

const INSTRUCTION_FILES = [
  "AGENTS.md",
  "AGENTS.override.md",
  "CLAUDE.md",
  "GEMINI.md",
];

function finding(severity, code, file, line, message, hint) {
  return {
    ruleId: id,
    code,
    scope,
    severity,
    path: file,
    line,
    message,
    hint,
  };
}

export function run(ctx) {
  const cfg = ctx.config.rules[id];
  const severity = cfg.severity;
  const repoRoot = path.resolve(ctx.repoRoot ?? ctx.targetDir);
  const home = path.resolve(ctx.homeDir);
  const repoInsideHome =
    repoRoot === home || repoRoot.startsWith(`${home}${path.sep}`);
  const findings = [];

  if (repoRoot !== home && repoRoot !== path.parse(repoRoot).root) {
    let dir = path.dirname(repoRoot);
    while (true) {
      for (const name of INSTRUCTION_FILES) {
        const file = path.join(dir, name);
        const st = statSafe(file);
        if (!st || !st.isFile()) continue;
        findings.push(
          finding(
            severity,
            "parent-instruction-bubbling",
            file,
            null,
            "Parent directory instruction file bubbles past the git root in Claude Code, OpenCode, and Gemini CLI while Codex stops at the repo root.",
            "Move parent workspace control files to a sibling directory so child repos have no ancestor AGENTS.md/CLAUDE.md.",
          ),
        );
      }

      if (repoInsideHome && dir === home) break;
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }

  const agentsFile = path.join(repoRoot, "AGENTS.md");
  const claudeFile = path.join(repoRoot, "CLAUDE.md");
  const agentsLinkStat = lstatSafe(agentsFile);
  const claudeLinkStat = lstatSafe(claudeFile);
  const agentsIsRegularFile = statSafe(agentsFile)?.isFile() === true;
  const claudeIsRegularFile = statSafe(claudeFile)?.isFile() === true;

  if (agentsIsRegularFile && claudeIsRegularFile) {
    const agentsReal = realpathSafe(agentsFile);
    const claudeReal = realpathSafe(claudeFile);
    const symlinkedToEachOther =
      (agentsLinkStat?.isSymbolicLink() || claudeLinkStat?.isSymbolicLink()) &&
      agentsReal &&
      claudeReal &&
      agentsReal === claudeReal;

    if (!symlinkedToEachOther) {
      const content = readTextFile(claudeFile) ?? "";
      const thinPointer =
        nonEmptyLineCount(content) <= 5 && content.includes("AGENTS.md");
      if (!thinPointer) {
        findings.push(
          finding(
            severity,
            "dual-entry-conflict",
            claudeFile,
            null,
            "Repository has both a substantive AGENTS.md and CLAUDE.md, creating a dual-entry source of truth.",
            "Replace CLAUDE.md with a thin pointer such as @AGENTS.md or make it a symlink to AGENTS.md.",
          ),
        );
      }
    }
  }

  return findings;
}
