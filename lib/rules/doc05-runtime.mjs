import path from "node:path";
import {
  readTextFile,
  walkFiles,
} from "../utils/fs.mjs";

export const id = "SG-DOC-05";
export const scope = "repo";

const SOURCE_EXTENSIONS = new Set([
  ".js",
  ".mjs",
  ".cjs",
  ".ts",
  ".mts",
  ".cts",
  ".jsx",
  ".tsx",
]);

const LOCKFILES = new Set([
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "bun.lock",
  "bun.lockb",
  "deno.lock",
]);

const SUPPRESSION = "shiftgate-ignore SG-DOC-05";

// `foreign-runtime-api` asks a question about a JavaScript/TypeScript project:
// does its own source call an API its policy does not allow? A repository with
// no JS/TS toolchain is not a Node-only project, so scanning a vendored bundle
// there produces a hit whose message is simply mislabelled.
const JS_MANIFESTS = new Set([
  "package.json",
  "deno.json",
  "deno.jsonc",
  "bunfig.toml",
  "jsr.json",
  "tsconfig.json",
]);

const VENDORED_SEGMENTS = new Set([
  "vendor",
  "vendors",
  "third_party",
  "third-party",
]);

const BUN_SHEBANG_RE = /^#!.*\bbun\b/;
const BUN_IMPORT_RE = /\b(?:from|import\s*\(|require\s*\()\s*["']bun:/;
const BUN_API_RE =
  /(?<![\w.$'"`])Bun\.(serve|file|write|spawn|spawnSync|sql|sqlite|password|hash|env|argv|main|version|which|sleep|peek|Glob|Transpiler|Build|build|CryptoHasher|connect|listen)\b/;

const DENO_SHEBANG_RE = /^#!.*\bdeno\b/;
const DENO_IMPORT_RE = /\bfrom\s+["'](?:jsr:|https:\/\/deno\.land\/)/;
const DENO_API_RE =
  /(?<![\w.$'"`])Deno\.(serve|readTextFile|writeTextFile|Command|env|args|exit|stat|mkdir|remove|open|connect|listen|test|version)\b/;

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

function stripComments(lines) {
  let inBlock = false;
  return lines.map((line) => {
    let out = "";
    let index = 0;

    while (index < line.length) {
      if (inBlock) {
        const end = line.indexOf("*/", index);
        if (end === -1) {
          index = line.length;
          break;
        }
        inBlock = false;
        index = end + 2;
        continue;
      }

      const ch = line[index];
      if (ch === '"' || ch === "'" || ch === "`") {
        const quote = ch;
        out += ch;
        index += 1;
        while (index < line.length) {
          out += line[index];
          if (line[index] === "\\" && index + 1 < line.length) {
            out += line[index + 1];
            index += 2;
            continue;
          }
          if (line[index] === quote) {
            index += 1;
            break;
          }
          index += 1;
        }
        continue;
      }

      if (ch === "/" && line[index + 1] === "/") break;
      if (ch === "/" && line[index + 1] === "*") {
        inBlock = true;
        index += 2;
        continue;
      }

      out += ch;
      index += 1;
    }

    return out;
  });
}

function isSuppressed(lines, index) {
  if (lines[index].includes(SUPPRESSION)) return true;
  return index > 0 && lines[index - 1].includes(SUPPRESSION);
}

export function run(ctx) {
  const cfg = ctx.config.rules[id];
  const severity = cfg.severity;
  const repoRoot = path.resolve(ctx.repoRoot ?? ctx.targetDir);
  const files = walkFiles(repoRoot, {
    ignorePaths: ctx.config.ignorePaths,
  });

  // The default allowedRuntimes is a guess. A lockfile is the repository
  // answering the same question, so let observed evidence complete the guess —
  // but never override a list the user wrote down on purpose.
  const observed = new Set();
  if (!ctx.config.allowedRuntimesExplicit) {
    for (const file of files) {
      const name = path.basename(file);
      if (name === "bun.lock" || name === "bun.lockb") observed.add("bun");
      else if (name === "deno.lock") observed.add("deno");
    }
  }
  const allowed = new Set([...ctx.config.allowedRuntimes, ...observed]);
  const hasJsToolchain = files.some((file) => {
    const name = path.basename(file);
    return JS_MANIFESTS.has(name) || LOCKFILES.has(name);
  });
  const findings = [];

  for (const file of files) {
    const name = path.basename(file);
    if (!allowed.has("bun") && (name === "bun.lock" || name === "bun.lockb")) {
      findings.push(
        finding(
          severity,
          "disallowed-lockfile",
          file,
          null,
          `${name} is not allowed because bun is not in allowedRuntimes.`,
          "Remove the Bun lockfile or add \"bun\" to allowedRuntimes.",
        ),
      );
    }
    if (!allowed.has("deno") && name === "deno.lock") {
      findings.push(
        finding(
          severity,
          "disallowed-lockfile",
          file,
          null,
          "deno.lock is not allowed because deno is not in allowedRuntimes.",
          "Remove the Deno lockfile or add \"deno\" to allowedRuntimes.",
        ),
      );
    }
  }

  const lockfilesByDir = new Map();
  for (const file of files) {
    const name = path.basename(file);
    if (!LOCKFILES.has(name)) continue;
    const dir = path.dirname(file);
    const names = lockfilesByDir.get(dir) ?? [];
    names.push(name);
    lockfilesByDir.set(dir, names);
  }
  for (const [dir, names] of lockfilesByDir) {
    if (names.length < 2) continue;
    findings.push(
      finding(
        severity,
        "multi-lockfile-dir",
        dir,
        null,
        `Directory contains multiple lockfiles: ${names.sort().join(", ")}.`,
        "Keep a single package manager lockfile per directory.",
      ),
    );
  }

  // Without a JS/TS manifest the repository is not a JavaScript project, and
  // whatever `.js` files it carries came with something else.
  for (const file of hasJsToolchain ? files : []) {
    const relative = path.relative(repoRoot, file);
    if (relative.split(path.sep).some((segment) => VENDORED_SEGMENTS.has(segment))) {
      continue;
    }
    const extension = path.extname(file).toLowerCase();
    const hasSourceExtension = SOURCE_EXTENSIONS.has(extension);
    if (!hasSourceExtension && extension !== "") continue;

    const content = readTextFile(file);
    if (content === null) continue;
    if (!hasSourceExtension && !content.startsWith("#!")) continue;

    const originalLines = content.replace(/\r\n/g, "\n").split("\n");
    const codeLines = stripComments(originalLines);

    for (let index = 0; index < codeLines.length; index += 1) {
      if (isSuppressed(originalLines, index)) continue;
      const line = codeLines[index];
      if (line.trim().length === 0) continue;

      const checks = [];
      if (!allowed.has("bun")) {
        checks.push(
          {
            re: BUN_SHEBANG_RE,
            onlyFirstLine: true,
            message:
              "Bun shebang found in a repository whose allowedRuntimes do not include bun.",
            code: "foreign-runtime-api",
          },
          {
            re: BUN_IMPORT_RE,
            message: "Import or require specifier uses the bun: protocol.",
            code: "foreign-runtime-api",
          },
          {
            re: BUN_API_RE,
            message: "Known Bun runtime API access found.",
            code: "foreign-runtime-api",
          },
        );
      }
      if (!allowed.has("deno")) {
        checks.push(
          {
            re: DENO_SHEBANG_RE,
            onlyFirstLine: true,
            message:
              "Deno shebang found in a repository whose allowedRuntimes do not include deno.",
            code: "foreign-runtime-api",
          },
          {
            re: DENO_IMPORT_RE,
            message: "Import specifier uses a Deno-only URL.",
            code: "foreign-runtime-api",
          },
          {
            re: DENO_API_RE,
            message: "Known Deno runtime API access found.",
            code: "foreign-runtime-api",
          },
        );
      }

      for (const check of checks) {
        if (check.onlyFirstLine && index !== 0) continue;
        const match = line.match(check.re);
        if (!match) continue;
        findings.push(
          finding(
            severity,
            check.code,
            file,
            index + 1,
            `${check.message} Matched "${match[0]}".`,
            "Use Node built-in modules only, or allowlist the runtime in allowedRuntimes.",
          ),
        );
      }
    }
  }

  return findings;
}
