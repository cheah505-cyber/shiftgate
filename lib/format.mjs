const RULE_LABELS = {
  "SG-DOC-01": "L0 global instructions",
  "SG-DOC-02": "Global skills hygiene",
  "SG-DOC-03": "Parent-directory bubbling & entry conflicts",
  "SG-DOC-04": "Black-box global memory & Layer-2 gitignore",
  "SG-DOC-05": "Code-layer runtime boundaries",
  "SG-DOC-06": "Handoff & summary context budgets",
};

export function renderJson(report) {
  return `${JSON.stringify(report, null, 2)}\n`;
}

function findingLocation(item) {
  if (!item.path) return "global";
  return item.line === null ? item.path : `${item.path}:${item.line}`;
}

export function renderTerminal(report, exitCode) {
  const lines = [];
  lines.push(`shiftgate doctor v${report.version}`);
  lines.push(
    `Target: ${report.targetDir} (repo root: ${report.repoRoot})`,
  );
  lines.push("");

  for (const rule of report.rules) {
    const ruleFindings = report.findings.filter(
      (item) => item.ruleId === rule.id,
    );
    const countSuffix =
      ruleFindings.length > 0
        ? ` (${ruleFindings.length} finding${ruleFindings.length === 1 ? "" : "s"})`
        : "";
    lines.push(`[${rule.status}] ${rule.id}  ${RULE_LABELS[rule.id]}${countSuffix}`);

    for (const item of ruleFindings) {
      lines.push(
        `       - [${item.severity}] ${item.code}: ${findingLocation(item)}`,
      );
      lines.push(`         Hint: ${item.hint}`);
    }
  }

  lines.push("");
  lines.push(
    `Summary: ${report.summary.fail} FAIL, ${report.summary.warn} WARN, ${report.summary.pass} PASS, ${report.summary.skipped} SKIP (exit ${exitCode})`,
  );
  return `${lines.join("\n")}\n`;
}
