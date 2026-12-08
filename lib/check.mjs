import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  REQUIRED_FIELDS,
  STATUSES,
  fencedBlocks,
  findSection,
  hasNumberedItem,
  parseFrontmatter,
  parseSections,
  readText,
} from "./handoff.mjs";
import { VERSION } from "./config.mjs";
import { readTextResult } from "./utils/fs.mjs";
import { hasGitMarker } from "./utils/git.mjs";

export const CHECK_IDS = [
  "HANDOFF_PRESENT",
  "FRONTMATTER_FIELDS",
  "TIMESTAMPS",
  "VERIFY_COMMAND",
  "BODY_SECTIONS",
  "RECOVERY_PATHS",
  "INDEX_LINKS",
  "SECRETS",
  "GIT_STATE",
];

export const CHECK_SCHEMA_VERSION = "0.2";
export const CHECK_VERSION = VERSION;

const LIFECYCLE_COMMAND =
  /(?:^|[\s;&|/])(?:shiftgate(?:\.mjs)?|ahp(?:\.mjs)?|\S*handoff\.py)\s+(?:init|coldread|start|pause|complete|block|monitor|resume|stop)\b/i;
const CHECK_LIKE =
  /\b(?:test|tests|check|checks|lint|verify|verification|typecheck|tsc|eslint|pytest|jest|vitest|audit|doctor)\b/i;

const ISO_TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

// An ACTIVE handoff older than this is more likely forgotten than in progress.
const STALE_ACTIVE_DAYS = 30;

const SECRET_PATTERNS = [
  /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/,
  /\bsk-[A-Za-z0-9_-]{20,}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  /\bAIza[0-9A-Za-z_-]{35}\b/,
];

const PATH_EXTENSION =
  /\.(?:md|markdown|mjs|js|cjs|ts|tsx|jsx|json|ya?ml|toml|ini|cfg|txt|sh|py|rb|go|rs|java|c|h|css|html)$/i;

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export class CheckConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "CheckConfigError";
  }
}

export function loadCheckDisabled(repoRoot) {
  const file = path.join(repoRoot, ".shiftgate.json");
  const { text, error } = readTextResult(file);
  if (error === "not found") return {};
  if (error) throw new CheckConfigError(`cannot read config: ${file} (${error})`);

  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new CheckConfigError(`invalid JSON in config: ${file}`);
  }
  if (!isPlainObject(raw)) throw new CheckConfigError("config root must be a JSON object");
  if (!isPlainObject(raw.check) || raw.check.disabled === undefined) return {};
  if (!isPlainObject(raw.check.disabled)) {
    throw new CheckConfigError("check.disabled must be an object");
  }

  const disabled = {};
  for (const [id, reason] of Object.entries(raw.check.disabled)) {
    if (!CHECK_IDS.includes(id)) {
      throw new CheckConfigError(`check.disabled.${id} is not a known check id`);
    }
    if (typeof reason !== "string" || reason.trim().length === 0) {
      throw new CheckConfigError(`check.disabled.${id} must have a non-empty reason`);
    }
    disabled[id] = reason;
  }
  return disabled;
}

function result(id, status, message) {
  return { id, status, message };
}

function passed(message) {
  return { status: "PASS", message };
}

function skipped(message) {
  return { status: "SKIP", message };
}

function failed(message) {
  return { status: "FAIL", message };
}

function warned(message) {
  return { status: "WARN", message };
}

function todayString() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function utcDate(value) {
  const instant = Date.parse(value);
  return Number.isNaN(instant) ? "" : new Date(instant).toISOString().slice(0, 10);
}

function git(repoRoot, args) {
  return execFileSync("git", ["-C", repoRoot, "-c", "core.fsmonitor=false", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" },
  });
}

function candidatePath(token) {
  let value = token
    .replace(/^[`'"([{<]+/, "")
    .replace(/[`'")\]}>.,;:!?]+$/, "");
  if (!value) return null;
  if (value.includes("://")) return null;
  if (value.startsWith("~") || value.startsWith("$")) return null;
  if (value.startsWith("-")) return null;
  if (value.includes("{{") || value.includes("*") || value.includes("=")) {
    return null;
  }
  if (path.isAbsolute(value)) return null;
  if (!value.includes("/") && !PATH_EXTENSION.test(value)) return null;
  value = value.replace(/^\.\//, "");
  return value === "." ? null : value;
}

function recoveryPaths(text) {
  const paths = new Set();
  for (const block of fencedBlocks(text)) {
    for (const line of block.split(/\r?\n/)) {
      for (const token of line.split(/\s+/)) {
        const candidate = candidatePath(token);
        if (candidate) paths.add(candidate);
      }
    }
  }
  return [...paths];
}

function secretFinding(content) {
  if (!content) return null;
  for (const line of content.split(/\r?\n/)) {
    if (SECRET_PATTERNS.some((pattern) => pattern.test(line))) {
      return line.trim();
    }
  }
  return null;
}

export function runCheck({ targetDir, repoRoot } = {}, options = {}) {
  const root = repoRoot ?? targetDir;
  const disabled = options.disabled ?? {};
  const handoffPath = path.join(root, "HANDOFF.md");
  const { text: handoffText = null, error: handoffError } = readTextResult(handoffPath);
  const handoffUnavailable = handoffError === "not found" ? "HANDOFF.md missing" : "HANDOFF.md unreadable";
  const results = [];

  const add = (id, outcome) => {
    if (Object.hasOwn(disabled, id)) {
      results.push(result(id, "SKIP", `disabled: ${disabled[id]}`));
    } else {
      results.push(result(id, outcome.status, outcome.message));
    }
  };

  add(
    "HANDOFF_PRESENT",
    handoffText === null
      ? failed(handoffError === "not found"
        ? "HANDOFF.md not found at the repository root"
        : `cannot read HANDOFF.md: ${handoffError}`)
      : passed("HANDOFF.md present"),
  );

  const parsed = handoffText === null
    ? { hasFrontmatter: false, fields: {}, body: "" }
    : parseFrontmatter(handoffText);
  const fields = parsed.fields;

  if (handoffText === null) {
    for (const id of [
      "FRONTMATTER_FIELDS",
      "TIMESTAMPS",
      "VERIFY_COMMAND",
      "BODY_SECTIONS",
      "RECOVERY_PATHS",
    ]) {
      add(id, skipped(handoffUnavailable));
    }
  } else {
    if (!parsed.hasFrontmatter) {
      add("FRONTMATTER_FIELDS", failed("frontmatter block not found"));
    } else {
      const missing = REQUIRED_FIELDS.filter(
        (name) => typeof fields[name] !== "string" || fields[name].trim() === "",
      );
      if (missing.length > 0) {
        add("FRONTMATTER_FIELDS", failed(`missing fields: ${missing.join(", ")}`));
      } else if (!STATUSES.includes(fields.status)) {
        add(
          "FRONTMATTER_FIELDS",
          failed(`status must be one of ${STATUSES.join(", ")}`),
        );
      } else {
        add("FRONTMATTER_FIELDS", passed("all 6 required fields present"));
      }
    }

    const timestamp = fields.updated_at;
    if (!timestamp) {
      add("TIMESTAMPS", skipped("updated_at missing"));
    } else if (!ISO_TIMESTAMP.test(timestamp)) {
      add("TIMESTAMPS", failed("updated_at is not ISO-8601 with a timezone"));
    } else {
      const parsedTime = Date.parse(timestamp);
      if (Number.isNaN(parsedTime)) {
        add("TIMESTAMPS", failed("updated_at is not a parseable timestamp"));
      } else {
        const problems = [];
        const notices = [];
        if (parsedTime > Date.now() + 5 * 60 * 1000) {
          problems.push("updated_at is in the future");
        }

        // Optional: an ordering rule only. A free-form value is ignored rather than
        // rejected, because optional fields stay unvalidated by contract.
        const verifiedTime = ISO_TIMESTAMP.test(fields.last_verified_at ?? "")
          ? Date.parse(fields.last_verified_at)
          : Number.NaN;
        if (!Number.isNaN(verifiedTime) && verifiedTime > parsedTime) {
          problems.push("last_verified_at is later than updated_at");
        }

        // A paused handoff is expected to age; a still-active one is not.
        const staleDays = (Date.now() - parsedTime) / 86_400_000;
        if (fields.status === "ACTIVE" && staleDays > STALE_ACTIVE_DAYS) {
          notices.push(
            `ACTIVE handoff has not been updated for ${Math.floor(staleDays)} days (limit ${STALE_ACTIVE_DAYS})`,
          );
        }

        if (problems.length > 0) {
          add("TIMESTAMPS", failed(problems.join("; ")));
        } else if (notices.length > 0) {
          add("TIMESTAMPS", warned(notices.join("; ")));
        } else {
          add("TIMESTAMPS", passed("updated_at is valid and not in the future"));
        }
      }
    }

    const verify = fields.last_verified_command;
    if (!verify) {
      add("VERIFY_COMMAND", skipped("last_verified_command missing"));
    } else if (LIFECYCLE_COMMAND.test(verify)) {
      add("VERIFY_COMMAND", failed("lifecycle command cannot be a verification"));
    } else if (!CHECK_LIKE.test(verify)) {
      add("VERIFY_COMMAND", warned("command does not look like a check or test"));
    } else {
      add("VERIFY_COMMAND", passed("looks like a check or test command"));
    }

    const sections = parseSections(parsed.body);
    const pause = findSection(sections, /pause\s+point/i);
    const next = findSection(sections, /next\s+action/i);
    const recovery = findSection(sections, /recovery/i);

    if (!pause || !next || !recovery) {
      add("BODY_SECTIONS", failed("missing §1 pause point, §2 next action, or §3 recovery"));
    } else if (
      !(pause.offset < next.offset && next.offset < recovery.offset)
    ) {
      add("BODY_SECTIONS", failed("required sections are not in order"));
    } else if (!hasNumberedItem(next.body)) {
      add("BODY_SECTIONS", failed("§2 has no numbered item"));
    } else {
      add("BODY_SECTIONS", passed("§1–§3 present, in order"));
    }

    if (!recovery) {
      add("RECOVERY_PATHS", skipped("recovery section missing"));
    } else if (fencedBlocks(recovery.body).length === 0) {
      add("RECOVERY_PATHS", failed("recovery section has no fenced code block"));
    } else {
      const missing = recoveryPaths(recovery.body).filter(
        (relative) => !fs.existsSync(path.join(root, relative)),
      );
      if (missing.length > 0) {
        add("RECOVERY_PATHS", failed(`missing paths: ${missing.join(", ")}`));
      } else {
        add("RECOVERY_PATHS", passed("all relative recovery paths exist"));
      }
    }
  }

  const indexOutcome = checkIndex(root);
  add("INDEX_LINKS", indexOutcome);

  const secret = secretFinding(readText(path.join(root, "AGENTS.md"))) ||
    secretFinding(handoffText) || secretFinding(readText(path.join(root, "INDEX.md")));
  add(
    "SECRETS",
    secret ? failed("high-confidence secret pattern found") : passed("no secret patterns found"),
  );

  add(
    "GIT_STATE",
    handoffText === null
      ? skipped(handoffUnavailable)
      : gitState({ root, fields, status: fields.status }),
  );

  const strict = options.strict === true;
  const fail = results.filter((item) => item.status === "FAIL").length;
  const warn = results.filter((item) => item.status === "WARN").length;
  const pass = results.filter((item) => item.status === "PASS").length;
  const skip = results.filter((item) => item.status === "SKIP").length;

  let status = "PASS";
  if (fail > 0 || (strict && warn > 0)) status = "FAIL";
  else if (warn > 0) status = "WARN";

  return {
    schemaVersion: CHECK_SCHEMA_VERSION,
    tool: "shiftgate",
    version: CHECK_VERSION,
    command: "check",
    repoRoot: root,
    summary: { status, fail, warn, pass, skip },
    checks: results,
  };
}

function checkIndex(root) {
  const indexPath = path.join(root, "INDEX.md");
  const content = readText(indexPath);
  if (content === null) return skipped("INDEX.md not present");

  const dead = [];
  let unparsed = false;
  const linkStart = /\[[^\[\]\r\n]*\]\([ \t]*/g;
  const destination = /(?:<([^<>\\\r\n]*)>|([^\s()<>\\]*))(?:[ \t]+(?:(?:"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'|\([^()\r\n]*\))[ \t]*)?)?\)/y;
  let start;
  while ((start = linkStart.exec(content)) !== null) {
    destination.lastIndex = linkStart.lastIndex;
    const match = destination.exec(content);
    if (!match) {
      unparsed = true;
      continue;
    }
    linkStart.lastIndex = destination.lastIndex;
    const target = match[1] ?? match[2];
    if (!target || target.startsWith("#")) continue;
    if (/^(?:https?:|mailto:|tel:)/i.test(target)) continue;
    if (target.startsWith("/")) continue;
    let relative;
    try {
      relative = decodeURIComponent(target.split(/[?#]/, 1)[0]);
    } catch {
      unparsed = true;
      continue;
    }
    if (!relative || path.isAbsolute(relative)) continue;
    if (relative.includes("\0")) {
      unparsed = true;
      continue;
    }
    if (!fs.existsSync(path.resolve(root, relative))) dead.push(relative);
  }

  const dynamicCell =
    /^(?:当前阶段|暂停点|下一动作|当前状态|next action|pause point|current phase|current status|current state)$/i;
  const dynamicHeading =
    /^#{1,6}\s*(?:当前状态|暂停点|下一动作|current status|next action|pause point)/i;
  const dynamicKeyValue = /(?:最近活跃|current phase|last active)\s*[:=]/i;

  const dynamic = content
    .split(/\r?\n/)
    .some((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith("|")) {
        const cells = trimmed.split("|").slice(1, -1);
        if (cells.some((cell) => dynamicCell.test(cell.trim()))) return true;
      }
      if (dynamicHeading.test(trimmed)) return true;
      return dynamicKeyValue.test(line);
    });

  if (dead.length > 0) return failed(`dead links: ${dead.join(", ")}`);
  if (dynamic) return warned("INDEX.md contains a dynamic-state row");
  if (unparsed) return warned("INDEX.md contains unparsed link syntax");
  return passed("local links resolve and no dynamic rows");
}

function gitState({ root, fields, status }) {
  if (!hasGitMarker(root)) {
    return skipped("not a git repository");
  }

  let porcelain;
  try {
    porcelain = git(root, ["status", "--porcelain=v1", "--untracked-files=normal"]);
  } catch {
    return skipped("git state unavailable");
  }

  const changed = porcelain
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line) => line.slice(3).replace(/^.* -> /, "").replace(/^"|"$/g, ""));
  const handoffDirty = changed.some(
    (name) => name === "HANDOFF.md" || name.endsWith("/HANDOFF.md"),
  );
  const otherDirty = changed.filter(
    (name) => name !== "HANDOFF.md" && !name.endsWith("/HANDOFF.md"),
  );

  if (otherDirty.length > 0 && (status === "PAUSED" || status === "COMPLETE")) {
    return failed(`dirty tree under ${status}: ${otherDirty.slice(0, 3).join(", ")}`);
  }

  if (handoffDirty) {
    const updatedDate = String(fields.updated_at ?? "").slice(0, 10);
    const outcome =
      updatedDate && updatedDate < todayString()
        ? " (updated_at is older than today; this can warn once committed)"
        : "";
    return warned(`commit-day comparison deferred: HANDOFF.md is uncommitted${outcome}`);
  }

  let gitDir = "";
  try {
    gitDir = git(root, ["rev-parse", "--absolute-git-dir"]).trim();
  } catch {
    gitDir = "";
  }
  if (gitDir && fs.existsSync(path.join(gitDir, "shallow"))) {
    return warned("shallow clone: commit-day comparison skipped");
  }

  let commitDate = "";
  try {
    commitDate = utcDate(git(root, ["log", "-1", "--format=%cI", "--", "HANDOFF.md"]).trim());
  } catch {
    commitDate = "";
  }
  if (!commitDate) return warned("commit-day comparison skipped: no HANDOFF.md commit");

  const updatedDate = ISO_TIMESTAMP.test(fields.updated_at) ? utcDate(fields.updated_at) : "";
  if (updatedDate && updatedDate !== commitDate) {
    return warned(
      `HANDOFF.md commit day ${commitDate} does not match updated_at ${updatedDate}`,
    );
  }
  return passed("clean tree and HANDOFF.md commit day matches updated_at");
}

export function exitCodeForCheck(report) {
  return report.summary.status === "FAIL" ? 1 : 0;
}

export function renderCheckTerminal(report, exitCode) {
  const lines = [];
  lines.push(`shiftgate check v${report.version}`);
  lines.push(`Repo root: ${report.repoRoot}`);
  lines.push("");
  for (const check of report.checks) {
    lines.push(`[${check.status}] ${check.id}  ${check.message}`);
  }
  lines.push("");
  lines.push(
    `Summary: ${report.summary.fail} FAIL, ${report.summary.warn} WARN, ` +
      `${report.summary.pass} PASS, ${report.summary.skip} SKIP (exit ${exitCode})`,
  );
  lines.push(
    "Note: check verifies structure and a few cross-file facts; it cannot tell whether a claim in HANDOFF.md is true.",
  );
  return `${lines.join("\n")}\n`;
}
