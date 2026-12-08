#!/usr/bin/env node
// Aggregate the per-repository doctor reports produced by run.sh, and re-check
// every finding against the clone on disk so each hit carries a mechanical verdict.
//
// Usage: node aggregate.mjs [surveyRoot]
import fs from "node:fs";
import path from "node:path";

const root = process.argv[2] ?? process.env.SURVEY_ROOT ?? "/tmp/sg-survey";
const work = path.join(root, "work");
const out = path.join(root, "out");

const LOCK = new Set([
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "bun.lock",
  "bun.lockb",
  "deno.lock",
]);
const BUDGET = { entry: 200, handoff: 150 };

const isFile = (p) => {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
};
const isLink = (p) => {
  try {
    return fs.lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
};
const nonEmpty = (p) => {
  try {
    return fs
      .readFileSync(p, "utf8")
      .replace(/\r\n/g, "\n")
      .split("\n")
      .filter((l) => l.trim().length > 0).length;
  } catch {
    return null;
  }
};
const readLine = (p, n) => {
  try {
    return fs.readFileSync(p, "utf8").split("\n")[n - 1] ?? "";
  } catch {
    return null;
  }
};

// sample.tsv ships next to this script; --config overrides in run.sh keep the
// sampled repositories' own .shiftgate.json out of the measurement.
const sampleFile = path.join(path.dirname(new URL(import.meta.url).pathname), "sample.tsv");
const rows = fs
  .readFileSync(sampleFile, "utf8")
  .trim()
  .split("\n")
  .map((l) => {
    const [name, size, stars, lang] = l.split("\t");
    return { name, sizeKB: Number(size), stars: Number(stars), lang };
  });

// Mechanical re-check of one finding against the clone on disk. A "true" verdict
// means the finding's factual claim holds; it does not mean the finding is useful.
function verify(dir, f) {
  const abs = f.pathRel && f.pathRel !== "global" ? path.join(dir, f.pathRel) : null;
  switch (f.code) {
    case "disallowed-lockfile":
      return { verdict: isFile(abs) ? "true" : "false", note: "lockfile present on disk" };
    case "multi-lockfile-dir": {
      let names = [];
      try {
        names = fs.readdirSync(path.join(dir, f.pathRel)).filter((n) => LOCK.has(n)).sort();
      } catch {
        names = [];
      }
      return { verdict: names.length >= 2 ? "true" : "false", note: `dir contains: ${names.join(", ") || "(none)"}` };
    }
    case "dual-entry-conflict": {
      const a = path.join(dir, "AGENTS.md");
      const c = path.join(dir, "CLAUDE.md");
      const both = isFile(a) && isFile(c);
      const sameLink = isLink(a) && isLink(c) && fs.realpathSync(a) === fs.realpathSync(c);
      const cl = nonEmpty(c);
      const body = isFile(c) ? fs.readFileSync(c, "utf8") : "";
      const thin = cl !== null && cl <= 5 && body.includes("AGENTS.md");
      return {
        verdict: both && !sameLink && !thin ? "true" : "false",
        note: `AGENTS.md=${nonEmpty(a)} line(s), CLAUDE.md=${cl} line(s), sameSymlink=${Boolean(sameLink)}`,
      };
    }
    case "oversized-entry-doc": {
      const n = nonEmpty(abs);
      return {
        verdict: n !== null && n > BUDGET.entry ? "true" : "false",
        note: `${abs ? path.basename(abs) : "?"} has ${n} non-empty line(s), budget ${BUDGET.entry}`,
      };
    }
    case "oversized-handoff": {
      const n = nonEmpty(abs);
      return {
        verdict: n !== null && n > BUDGET.handoff ? "true" : "false",
        note: `HANDOFF.md has ${n} non-empty line(s), budget ${BUDGET.handoff}`,
      };
    }
    case "foreign-runtime-api": {
      const line = f.line ? readLine(abs, f.line) : null;
      const hit =
        line !== null &&
        (/Bun\.[A-Za-z]/.test(line) ||
          /bun:/.test(line) ||
          /Deno\.[A-Za-z]/.test(line) ||
          /jsr:|deno\.land/.test(line) ||
          /^#!.*\b(?:bun|deno)\b/.test(line));
      return {
        verdict: hit ? "true" : "false",
        note: line === null ? "line unreadable" : `line ${f.line}: ${line.trim().slice(0, 90)}`,
      };
    }
    default:
      return { verdict: "unverifiable", note: `no verifier for ${f.code}` };
  }
}

const repos = [];
for (const r of rows) {
  const slug = r.name.replace("/", "__");
  const dir = path.join(work, slug);
  const rec = { ...r, slug, cloned: isFile(path.join(dir, ".git", "HEAD")), findings: [] };
  let report;
  try {
    if (!rec.cloned) throw new Error("clone missing");
    report = JSON.parse(fs.readFileSync(path.join(out, `${slug}.json`), "utf8"));
  } catch (e) {
    rec.error = e.message;
    repos.push(rec);
    continue;
  }
  rec.summary = report.summary;

  rec.rootLockfiles = fs.readdirSync(dir).filter((n) => LOCK.has(n)).sort();
  rec.hasAgentsMd = isFile(path.join(dir, "AGENTS.md"));
  rec.hasClaudeMd = isFile(path.join(dir, "CLAUDE.md"));
  rec.agentsLines = rec.hasAgentsMd ? nonEmpty(path.join(dir, "AGENTS.md")) : null;
  rec.claudeLines = rec.hasClaudeMd ? nonEmpty(path.join(dir, "CLAUDE.md")) : null;
  rec.hasHandoff = isFile(path.join(dir, "HANDOFF.md"));

  rec.findings = report.findings.map((f) => {
    const rel = f.path && f.path.startsWith(dir + path.sep) ? path.relative(dir, f.path) : f.path;
    const item = {
      ruleId: f.ruleId,
      code: f.code,
      severity: f.severity,
      pathRel: rel,
      line: f.line,
      message: f.message,
    };
    item.check = verify(dir, item);
    return item;
  });
  repos.push(rec);
}

const cloned = repos.filter((r) => r.cloned && !r.error);
const findings = cloned.flatMap((r) => r.findings.map((f) => ({ repo: r.name, ...f })));

const byCode = {};
for (const f of findings) {
  const b = (byCode[f.code] ??= {
    code: f.code,
    ruleId: f.ruleId,
    severity: f.severity,
    count: 0,
    repos: new Set(),
    trueVerdict: 0,
    falseVerdict: 0,
    unverifiable: 0,
  });
  b.count += 1;
  b.repos.add(f.repo);
  if (f.check.verdict === "true") b.trueVerdict += 1;
  else if (f.check.verdict === "false") b.falseVerdict += 1;
  else b.unverifiable += 1;
}
for (const b of Object.values(byCode)) {
  b.repoCount = b.repos.size;
  delete b.repos;
}

const summary = {
  generatedAt: new Date().toISOString(),
  toolVersion: JSON.parse(
    fs.readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
  ).version,
  invocation: "doctor <repo> --no-host --json --config <surveyRoot>/default.json",
  sample: {
    listed: rows.length,
    cloned: cloned.length,
    failed: repos.filter((r) => r.error).map((r) => `${r.name}: ${r.error}`),
  },
  outcomeCounts: {
    anyFinding: cloned.filter((r) => r.findings.length > 0).length,
    clean: cloned.filter((r) => r.findings.length === 0).length,
  },
  opportunities: {
    hasAgentsMd: cloned.filter((r) => r.hasAgentsMd).length,
    hasClaudeMd: cloned.filter((r) => r.hasClaudeMd).length,
    hasBoth: cloned.filter((r) => r.hasAgentsMd && r.hasClaudeMd).length,
    hasHandoff: cloned.filter((r) => r.hasHandoff).length,
    shipsRootLockfile: cloned.filter((r) => r.rootLockfiles.length > 0).length,
    shipsBunLock: cloned.filter((r) => r.rootLockfiles.some((n) => n === "bun.lock" || n === "bun.lockb")).length,
    shipsDenoLock: cloned.filter((r) => r.rootLockfiles.includes("deno.lock")).length,
    multiRootLockfiles: cloned.filter((r) => r.rootLockfiles.length > 1).length,
  },
  byCode,
  findings: findings.map((f) => ({
    repo: f.repo,
    code: f.code,
    ruleId: f.ruleId,
    severity: f.severity,
    path: f.pathRel,
    line: f.line,
    verdict: f.check.verdict,
    note: f.check.note,
  })),
  perRepo: repos.map((r) => ({
    name: r.name,
    lang: r.lang,
    stars: r.stars,
    sizeKB: r.sizeKB,
    cloned: r.cloned,
    error: r.error ?? null,
    findings: r.findings.length,
    status: r.summary?.status ?? null,
    rootLockfiles: r.rootLockfiles ?? [],
    agentsLines: r.agentsLines ?? null,
    claudeLines: r.claudeLines ?? null,
    hasHandoff: r.hasHandoff ?? false,
  })),
};

fs.writeFileSync(path.join(root, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
console.log(
  JSON.stringify(
    {
      sample: summary.sample,
      outcomeCounts: summary.outcomeCounts,
      opportunities: summary.opportunities,
      byCode,
    },
    null,
    2,
  ),
);
