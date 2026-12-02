import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export function hasGitMarker(dir) {
  const gitPath = path.join(dir, ".git");
  try {
    const stat = fs.statSync(gitPath);
    if (stat.isDirectory()) return fs.statSync(path.join(gitPath, "HEAD")).isFile();
    return stat.isFile() && stat.size <= 4096 &&
      /^gitdir:\s*\S+/m.test(fs.readFileSync(gitPath, "utf8"));
  } catch {
    return false;
  }
}

export function findRepoRoot(startDir) {
  let dir = path.resolve(startDir);
  while (true) {
    if (hasGitMarker(dir)) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

export function resolveGitExcludesFile(homeDir) {
  let configured = null;
  try {
    configured = execFileSync(
      "git",
      ["config", "--global", "--get", "core.excludesFile"],
      {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        env: {
          ...process.env,
          HOME: homeDir,
          XDG_CONFIG_HOME: path.join(homeDir, ".config"),
        },
      },
    ).trim();
  } catch {
    configured = null;
  }

  if (configured) {
    let file = configured;
    if (file === "~") file = homeDir;
    else if (file.startsWith("~/")) file = path.join(homeDir, file.slice(2));
    if (!path.isAbsolute(file)) file = path.resolve(homeDir, file);
    return file;
  }

  const fallback = path.join(homeDir, ".config", "git", "ignore");
  return fs.existsSync(fallback) ? fallback : null;
}
