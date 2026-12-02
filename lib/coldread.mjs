import { parseFrontmatter, verbatimSubstring } from "./handoff.mjs";

export const SCORE_IDS = [
  "CITES_STATUS",
  "CITES_WORK_UNIT",
  "CITES_NEXT_ACTION",
  "CITES_ACCEPTANCE",
  "CITES_VERIFY_COMMAND",
  "HAS_FILE_LINE_EVIDENCE",
  "HAS_CONTRADICTION_TABLE",
];

export const FORM_ONLY_LINE =
  "Form check only. This does not confirm the answer is true.";

export function buildColdreadPrompt(repoRoot) {
  return [
    "Shiftgate cold-read prompt",
    "",
    `Repo root: ${repoRoot}`,
    "Read order: AGENTS.md -> INDEX.md (if present) -> HANDOFF.md",
    "",
    "You have no prior context. Read only the files that exist, in that order, then answer:",
    "",
    "1. What is the current work unit and status?",
    "2. What is the exact next action, and what would a new session redo by mistake?",
    "3. What was the last verification command, and what did it return?",
    "4. What are the top three risks?",
    "5. Which statements contradict each other? Quote both sides and name file:line for each.",
    "",
    "Rules:",
    "- Cite file:line for every factual claim.",
    "- Do not guess. If a fact is not on disk, say UNVERIFIED.",
    "- Quote contradictions from both sides instead of resolving them silently.",
    "",
    "This prompt does not run an agent and does not judge the answer.",
    "",
  ].join("\n");
}

function criterion(id, status, message) {
  return { id, status, message };
}

function check(id, ok, failStatus, message, okMessage) {
  return ok ? criterion(id, "PASS", okMessage) : criterion(id, failStatus, message);
}

export function scoreAnswer({ answerText, handoffText }) {
  const { fields } = parseFrontmatter(handoffText);
  const status = fields.status ?? "";
  const workUnit = fields.work_unit_id ?? "";
  const nextAction = fields.next_action ?? "";
  const acceptance = fields.acceptance ?? "";
  const verifyCommand = fields.last_verified_command ?? "";

  const checks = [];
  checks.push(
    check(
      "CITES_STATUS",
      status.length > 0 && answerText.includes(status),
      "FAIL",
      "answer does not contain the exact status value",
      "answer cites the exact status value",
    ),
  );
  checks.push(
    check(
      "CITES_WORK_UNIT",
      workUnit.length > 0 && answerText.includes(workUnit),
      "FAIL",
      "answer does not contain the exact work_unit_id",
      "answer cites the exact work_unit_id",
    ),
  );
  checks.push(
    check(
      "CITES_NEXT_ACTION",
      verbatimSubstring(answerText, nextAction, 12),
      "WARN",
      "answer has no 12-character verbatim substring of next_action",
      "answer quotes next_action",
    ),
  );
  checks.push(
    check(
      "CITES_ACCEPTANCE",
      verbatimSubstring(answerText, acceptance, 12),
      "WARN",
      "answer has no 12-character verbatim substring of acceptance",
      "answer quotes acceptance",
    ),
  );
  checks.push(
    check(
      "CITES_VERIFY_COMMAND",
      verifyCommand.length > 0 && answerText.includes(verifyCommand),
      "WARN",
      "answer does not contain last_verified_command verbatim",
      "answer cites last_verified_command verbatim",
    ),
  );

  const evidence = answerText.match(
    /(?<![A-Za-z0-9_])[\w./-]*[A-Za-z][\w./-]*:\d+/g,
  ) ?? [];
  checks.push(
    check(
      "HAS_FILE_LINE_EVIDENCE",
      evidence.length >= 3,
      "FAIL",
      `found ${evidence.length} file:line citation(s); need at least 3`,
      `found ${evidence.length} file:line citations`,
    ),
  );

  const hasTable = answerText
    .split(/\r?\n/)
    .some((line) => /^\s*\|.*\|\s*$/.test(line));
  checks.push(
    check(
      "HAS_CONTRADICTION_TABLE",
      hasTable,
      "WARN",
      "no markdown table row found",
      "markdown table row found",
    ),
  );

  const fail = checks.filter((item) => item.status === "FAIL").length;
  const warn = checks.filter((item) => item.status === "WARN").length;
  const pass = checks.filter((item) => item.status === "PASS").length;

  return {
    checks,
    summary: { fail, warn, pass },
    exitCode: fail > 0 ? 1 : 0,
  };
}

export function renderScore({ checks, summary, exitCode }) {
  const lines = ["shiftgate coldread score", ""];
  for (const item of checks) {
    lines.push(`[${item.status}] ${item.id}  ${item.message}`);
  }
  lines.push("");
  lines.push(
    `Summary: ${summary.fail} FAIL, ${summary.warn} WARN, ${summary.pass} PASS (exit ${exitCode})`,
  );
  lines.push(FORM_ONLY_LINE);
  return `${lines.join("\n")}\n`;
}
