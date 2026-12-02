import fs from "node:fs";
import path from "node:path";
import { hasGitMarker } from "./git.mjs";

export const WORKSPACE_PATH_RE =
  /(?:~\/Projects\/|\/home\/[^/\s]+\/Projects\/|\/Users\/[^/\s]+\/Projects\/|[A-Za-z]:\\Users\\[^\\\s]+\\Projects\\)[^\s`'")]+/i;

export const GENERIC_REPO_NAMES = new Set([
  "docs",
  "test",
  "tests",
  "tools",
  "core",
  "main",
  "home",
  "work",
  "code",
  "apps",
  "packages",
  "scripts",
  "config",
  "utils",
]);

export const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".next",
  ".nuxt",
  ".venv",
  "target",
  "__pycache__",
  ".opencode/node_modules",
]);

export const MAX_TEXT_BYTES = 1024 * 1024;

function textReadError(stat) {
  if (!stat.isFile()) return "not a regular file";
  if (stat.size > MAX_TEXT_BYTES) return "too large (limit 1 MiB)";
  return null;
}

export function readTextResult(file) {
  let fd;
  try {
    const error = textReadError(fs.statSync(file));
    if (error) return { error };

    // Recheck the opened file in case the path changed after stat.
    fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NONBLOCK);
    const stat = fs.fstatSync(fd);
    const openedError = textReadError(stat);
    if (openedError) return { error: openedError };
    const bytes = Buffer.allocUnsafe(stat.size + 1);
    let length = 0;
    while (length < bytes.length) {
      const count = fs.readSync(fd, bytes, length, bytes.length - length, null);
      if (count === 0) return { text: bytes.toString("utf8", 0, length) };
      length += count;
    }
    return { error: length > MAX_TEXT_BYTES ? "too large (limit 1 MiB)" : "file grew during read" };
  } catch (error) {
    if (error.code === "ENOENT" && fd === undefined) {
      return { error: lstatSafe(file)?.isSymbolicLink() ? "not a regular file (dangling symlink)" : "not found" };
    }
    return { error: error.code ?? "read failed" };
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

export function readTextFile(file) {
  return readTextResult(file).text ?? null;
}

export function statSafe(file) {
  try {
    return fs.statSync(file);
  } catch {
    return null;
  }
}

export function lstatSafe(file) {
  try {
    return fs.lstatSync(file);
  } catch {
    return null;
  }
}

export function realpathSafe(file) {
  try {
    return fs.realpathSync(file);
  } catch {
    return null;
  }
}

export function isDirectory(file) {
  const st = statSafe(file);
  return Boolean(st && st.isDirectory());
}

export function listDir(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

export function lineCount(content) {
  return content.length === 0
    ? 0
    : content
        .replace(/\r\n/g, "\n")
        .replace(/\n$/, "")
        .split("\n").length;
}

export function nonEmptyLineCount(content) {
  return content
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0).length;
}

export function normalizeRel(file) {
  return file
    .split(path.sep)
    .join("/")
    .replace(/^\.\//, "")
    .replace(/\/+$/, "");
}

export function isIgnoredPath(relPath, ignorePaths) {
  const rel = normalizeRel(relPath);
  return ignorePaths.some((raw) => {
    const prefix = normalizeRel(raw);
    if (!prefix) return false;
    return (
      rel === prefix ||
      rel.startsWith(`${prefix}/`) ||
      rel.split("/").includes(prefix)
    );
  });
}

// Bounded, deterministic, read-only walk. Symlinks are never followed.
export function walkFiles(root, { ignorePaths = [], skipDirs = SKIP_DIRS } = {}) {
  const files = [];
  const stack = [root];

  while (stack.length > 0) {
    const dir = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }

    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (let i = entries.length - 1; i >= 0; i -= 1) {
      const entry = entries[i];
      const absPath = path.join(dir, entry.name);
      const relPath = path.relative(root, absPath);
      if (isIgnoredPath(relPath, ignorePaths)) continue;

      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        if (
          skipDirs.has(entry.name) ||
          skipDirs.has(normalizeRel(relPath))
        ) {
          continue;
        }
        stack.push(absPath);
      } else if (entry.isFile()) {
        files.push(absPath);
      }
    }
  }

  return files.sort();
}

export function findSiblingRepos(repoRoot) {
  const parent = path.dirname(repoRoot);
  const self = path.basename(repoRoot);
  let entries;
  try {
    entries = fs.readdirSync(parent, { withFileTypes: true });
  } catch {
    return [];
  }

  const names = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name === self) continue;
    if (entry.name.length < 4) continue;
    if (GENERIC_REPO_NAMES.has(entry.name.toLowerCase())) continue;
    if (hasGitMarker(path.join(parent, entry.name))) {
      names.push(entry.name);
    }
  }
  return names.sort();
}

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function compilePatterns(patterns) {
  return (patterns ?? []).map((pattern) => new RegExp(pattern, "i"));
}

export function wholeTokenRegex(value) {
  return new RegExp(
    `(?<![\\p{L}\\p{N}_-])${escapeRegex(value)}(?![\\p{L}\\p{N}_-])`,
    "iu",
  );
}
