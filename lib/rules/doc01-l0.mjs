import path from "node:path";
import {
  WORKSPACE_PATH_RE,
  compilePatterns,
  findSiblingRepos,
  wholeTokenRegex,
  lineCount,
  nonEmptyLineCount,
  readTextFile,
} from "../utils/fs.mjs";

export const id = "SG-DOC-01";
export const scope = "host";

const INPUT_FILES = [
  ".zcode/AGENTS.md",
  ".claude/CLAUDE.md",
  ".codex/AGENTS.md",
  ".codex/AGENTS.override.md",
  ".gemini/GEMINI.md",
  ".config/opencode/AGENTS.md",
  ".qwen/QWEN.md",
];

const SOURCE_OF_TRUTH_RE =
  /disk.*source of truth|source of truth|auto-?memory|unverified hint|磁盘为事实源|仓内文件|事实源/i;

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
  const allowlist = compilePatterns(cfg.allowlistPatterns);
  const domainPatterns = compilePatterns(cfg.domainLeakPatterns);
  const siblings = ctx.repoRoot ? findSiblingRepos(ctx.repoRoot) : [];
  const siblingMatchers = siblings.map((name) => ({
    name,
    re: wholeTokenRegex(name),
  }));

  const findings = [];

  for (const relPath of INPUT_FILES) {
    const file = path.join(ctx.homeDir, relPath);
    const content = readTextFile(file);
    if (content === null) continue;

    const lines = content.replace(/\r\n/g, "\n").split("\n");
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      if (allowlist.some((re) => re.test(line))) continue;

      const pathMatch = line.match(WORKSPACE_PATH_RE);
      if (pathMatch) {
        findings.push(
          finding(
            severity,
            "l0-project-path-leak",
            file,
            index + 1,
            `Global L0 instruction file contains hardcoded workspace project path "${pathMatch[0]}".`,
            "Remove host-specific project paths from global instructions and keep them inside the owning repository.",
          ),
        );
      }

      const sibling = siblingMatchers.find((matcher) => matcher.re.test(line));
      if (sibling) {
        findings.push(
          finding(
            severity,
            "l0-sibling-repo-leak",
            file,
            index + 1,
            `Global L0 instruction file references sibling repository "${sibling.name}".`,
            "Remove cross-project references from global instructions or allowlist the line in rules[\"SG-DOC-01\"].allowlistPatterns.",
          ),
        );
      }

      for (const re of domainPatterns) {
        if (re.test(line)) {
          findings.push(
            finding(
              severity,
              "l0-domain-pattern-leak",
              file,
              index + 1,
              `Global L0 instruction file matches configured domain leak pattern /${re.source}/.`,
              "Move domain-specific guidance into the owning project or allowlist the line.",
            ),
          );
        }
      }
    }

    if (
      nonEmptyLineCount(content) >= 20 &&
      !SOURCE_OF_TRUTH_RE.test(content)
    ) {
      findings.push(
        finding(
          severity,
          "l0-missing-source-of-truth-rule",
          file,
          null,
          "L0 instruction file has at least 20 non-empty lines but no disk-as-source-of-truth or unverified-memory guard.",
          "Add an explicit rule that disk files are the source of truth and auto-memory is an unverified hint.",
        ),
      );
    }

    if (lineCount(content) > ctx.config.budgets.agentsMaxLines) {
      findings.push(
        finding(
          severity,
          "l0-oversized",
          file,
          null,
          `L0 instruction file exceeds the ${ctx.config.budgets.agentsMaxLines}-line budget.`,
          "Move project-specific guidance into the owning repository and keep global instructions small.",
        ),
      );
    }
  }

  return findings;
}
