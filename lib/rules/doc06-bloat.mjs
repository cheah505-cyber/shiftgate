import path from "node:path";
import {
  lineCount,
  readTextFile,
  statSafe,
} from "../utils/fs.mjs";

export const id = "SG-DOC-06";
export const scope = "repo";

const ENTRY_FILES = ["AGENTS.md", "CLAUDE.md"];
const HANDOFF_FILE = "HANDOFF.md";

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

function checkEntryFile(file, ctx, findings) {
  const content = readTextFile(file);
  if (content === null) return;
  const count = lineCount(content);
  if (count > ctx.config.budgets.agentsMaxLines) {
    findings.push(
      finding(
        ctx.config.rules[id].severity,
        "oversized-entry-doc",
        file,
        null,
        `Entry file has ${count} lines, above the ${ctx.config.budgets.agentsMaxLines}-line budget.`,
        "Move session detail into HANDOFF.md or project docs and keep the entry file small.",
      ),
    );
  }
}

export function run(ctx) {
  const repoRoot = ctx.repoRoot ?? ctx.targetDir;
  const findings = [];

  for (const name of ENTRY_FILES) {
    checkEntryFile(path.join(repoRoot, name), ctx, findings);
  }

  const handoffFile = path.join(repoRoot, HANDOFF_FILE);
  const handoffContent = readTextFile(handoffFile);
  if (handoffContent !== null) {
    const count = lineCount(handoffContent);
    if (count > ctx.config.budgets.handoffMaxLines) {
      findings.push(
        finding(
          ctx.config.rules[id].severity,
          "oversized-handoff",
          handoffFile,
          null,
          `HANDOFF.md has ${count} lines, above the ${ctx.config.budgets.handoffMaxLines}-line budget.`,
          "Compress the handoff to the current working state, pause point, and next action.",
        ),
      );
    }
  }

  for (const name of ctx.config.summaryFiles) {
    const file = path.resolve(repoRoot, name);
    const st = statSafe(file);
    if (!st || !st.isFile()) continue;

    if (st.size > ctx.config.budgets.summaryFailBytes) {
      findings.push(
        finding(
          "FAIL",
          "oversized-summary-critical",
          file,
          null,
          `Summary file is ${st.size} bytes, above the ${ctx.config.budgets.summaryFailBytes}-byte hard ceiling.`,
          "Archive old entries and keep the project summary under the hard byte ceiling.",
        ),
      );
      continue;
    }

    const content = readTextFile(file) ?? "";
    const count = lineCount(content);
    if (
      count > ctx.config.budgets.summaryMaxLines ||
      st.size > ctx.config.budgets.summaryMaxBytes
    ) {
      findings.push(
        finding(
          ctx.config.rules[id].severity,
          "oversized-summary",
          file,
          null,
          `Summary file has ${count} lines and ${st.size} bytes, above the summary budget.`,
          "Archive older entries and keep the summary within the configured budget.",
        ),
      );
    }
  }

  return findings;
}
