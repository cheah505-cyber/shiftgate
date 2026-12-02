import * as doc01 from "./rules/doc01-l0.mjs";
import * as doc02 from "./rules/doc02-skills.mjs";
import * as doc03 from "./rules/doc03-bubbling.mjs";
import * as doc04 from "./rules/doc04-memory.mjs";
import * as doc05 from "./rules/doc05-runtime.mjs";
import * as doc06 from "./rules/doc06-bloat.mjs";
import { RULE_IDS, VERSION } from "./config.mjs";

export const RULES = [doc01, doc02, doc03, doc04, doc05, doc06];

const RULE_ORDER = new Map(RULE_IDS.map((ruleId, index) => [ruleId, index]));

function ruleStatus(findings) {
  if (findings.some((item) => item.severity === "FAIL")) return "FAIL";
  if (findings.some((item) => item.severity === "WARN")) return "WARN";
  return "PASS";
}

function sortFindings(findings) {
  return findings.sort((a, b) => {
    const order = RULE_ORDER.get(a.ruleId) - RULE_ORDER.get(b.ruleId);
    if (order !== 0) return order;
    const pathOrder = String(a.path ?? "").localeCompare(String(b.path ?? ""));
    if (pathOrder !== 0) return pathOrder;
    const lineOrder = (a.line ?? 0) - (b.line ?? 0);
    if (lineOrder !== 0) return lineOrder;
    return a.code.localeCompare(b.code);
  });
}

export function runDoctor(ctx, options = {}) {
  const host = options.host !== false;
  const repo = options.repo !== false;
  const strict = options.strict === true;
  const requestedRules =
    Array.isArray(options.ruleIds) && options.ruleIds.length > 0
      ? new Set(options.ruleIds)
      : null;

  const findings = [];
  const ruleReports = [];

  for (const rule of RULES) {
    const ruleConfig = ctx.config.rules[rule.id];
    const scopeEnabled = rule.scope === "host" ? host : repo;
    const requested = !requestedRules || requestedRules.has(rule.id);

    if (!scopeEnabled || !requested || ruleConfig.enabled === false) {
      ruleReports.push({
        id: rule.id,
        scope: rule.scope,
        status: "SKIP",
        findingCount: 0,
      });
      continue;
    }

    const ruleFindings = rule.run(ctx);
    for (const item of ruleFindings) {
      if (ruleConfig.severityExplicit) item.severity = ruleConfig.severity;
    }

    findings.push(...ruleFindings);
    ruleReports.push({
      id: rule.id,
      scope: rule.scope,
      status: ruleStatus(ruleFindings),
      findingCount: ruleFindings.length,
    });
  }

  sortFindings(findings);

  const fail = findings.filter((item) => item.severity === "FAIL").length;
  const warn = findings.filter((item) => item.severity === "WARN").length;
  const skipped = ruleReports.filter((item) => item.status === "SKIP").length;
  const pass = ruleReports.filter((item) => item.status === "PASS").length;

  let status = "PASS";
  if (fail > 0 || (strict && warn > 0)) status = "FAIL";
  else if (warn > 0) status = "WARN";

  return {
    schemaVersion: "0.1",
    tool: "shiftgate",
    version: VERSION,
    command: "doctor",
    timestamp: new Date().toISOString(),
    targetDir: ctx.targetDir,
    repoRoot: ctx.repoRoot,
    options: { host, repo, strict },
    summary: { status, fail, warn, pass, skipped },
    rules: ruleReports,
    findings,
  };
}

export function exitCodeFor(report) {
  return report.summary.status === "FAIL" ? 1 : 0;
}
