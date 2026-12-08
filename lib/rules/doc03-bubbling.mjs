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

// A file that only forwards to the other one is a pointer, whichever direction
// it points. A file a tool regenerates is not a maintained second source.
// "do not edit" is deliberately absent: prose like "do not edit pyproject.toml"
// is common in ordinary guidance and would hide real conflicts.
const GENERATED_MARKER =
  /<!--[^>]*\bBEGIN:[A-Za-z0-9_.-]+|\b(?:auto-?generated|machine-generated|generated automatically)\b/i;

function isGenerated(content) {
  return GENERATED_MARKER.test(content);
}

function isThinPointer(content, otherName) {
  return nonEmptyLineCount(content) <= 5 && content.includes(otherName);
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
            "Found a parent-directory instruction file above the repository root. Whether it affects an agent depends on the tool, version, and configuration: some may concatenate ancestor instruction files while others stop at the repository root. This scan does not confirm that any agent loaded it.",
            "Confirm whether this parent file is intentionally shared with every child repository, then verify whether each agent actually loads it. Do not move it as a generic fix; only relocate or scope it when the sharing is unintended.",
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
      const agentsContent = readTextFile(agentsFile) ?? "";
      const claudeContent = readTextFile(claudeFile) ?? "";
      const pointed =
        isThinPointer(agentsContent, "CLAUDE.md") ||
        isThinPointer(claudeContent, "AGENTS.md");
      const generated = isGenerated(agentsContent) || isGenerated(claudeContent);
      if (!pointed && !generated) {
        findings.push(
          finding(
            severity,
            "dual-entry-conflict",
            claudeFile,
            null,
            "Repository has both a substantive AGENTS.md and CLAUDE.md as regular files, which may create competing instruction sources. Which one an agent uses depends on the tool and configuration.",
            "Keep one substantive file and make the other a thin pointer such as @AGENTS.md, or a symlink, unless the split is deliberate and documented.",
          ),
        );
      }
    }
  }

  return findings;
}
