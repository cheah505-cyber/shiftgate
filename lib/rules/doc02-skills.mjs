import path from "node:path";
import {
  WORKSPACE_PATH_RE,
  findSiblingRepos,
  isDirectory,
  listDir,
  lstatSafe,
  readTextFile,
  realpathSafe,
  statSafe,
  walkFiles,
  wholeTokenRegex,
} from "../utils/fs.mjs";

export const id = "SG-DOC-02";
export const scope = "host";

const SHARED_DIR = ".agents/skills";

const CLIENTS = [
  { name: "zcode", dir: ".zcode/skills", coScan: true },
  { name: "opencode", dir: ".config/opencode/skills", coScan: true },
  { name: "codex", dir: ".codex/skills", coScan: true },
  { name: "gemini", dir: ".gemini/skills", coScan: true },
  { name: "claude", dir: ".claude/skills", coScan: false },
];

const REPO_CUE_RE =
  /\bclaudedocs\/|\bfor\s+[A-Z]{2,}\s+CLI\s+tool\b|\bPRs?\s+RTK\b|\bfor\s+RTK\b/i;

const SCRIPT_EXTENSIONS = new Set([".sh", ".ps1", ".py"]);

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

function containsSkillMd(dir) {
  if (statSafe(path.join(dir, "SKILL.md"))) return true;
  return walkFiles(dir).some((file) => path.basename(file) === "SKILL.md");
}

function containsScripts(dir) {
  return walkFiles(dir).some((file) =>
    SCRIPT_EXTENSIONS.has(path.extname(file).toLowerCase()),
  );
}

export function run(ctx) {
  const cfg = ctx.config.rules[id];
  const severity = cfg.severity;
  const allowSkills = new Set(cfg.allowlistSkills ?? []);
  const home = ctx.homeDir;
  const sharedDir = path.join(home, SHARED_DIR);
  const sharedReal = realpathSafe(sharedDir);
  const sharedEntries = isDirectory(sharedDir) ? listDir(sharedDir) : [];
  const siblingNames = ctx.repoRoot ? findSiblingRepos(ctx.repoRoot) : [];
  const siblingMatchers = siblingNames.map((name) => wholeTokenRegex(name));

  const scanned = [
    { label: "shared", dir: sharedDir, isShared: true, coScan: false },
    ...CLIENTS.map((client) => ({
      label: client.name,
      dir: path.join(home, client.dir),
      isShared: false,
      coScan: client.coScan,
    })),
  ];

  const findings = [];

  for (const target of scanned) {
    if (!isDirectory(target.dir)) continue;
    for (const entry of listDir(target.dir)) {
      const entryPath = path.join(target.dir, entry.name);
      const entryStat = lstatSafe(entryPath);
      if (!entryStat) continue;

      let isRealDirectory = false;

      if (entryStat.isSymbolicLink()) {
        const resolved = statSafe(entryPath);
        if (!resolved) {
          findings.push(
            finding(
              severity,
              "broken-skill-symlink",
              entryPath,
              null,
              "Skill symlink target does not exist.",
              "Repair or remove the broken skill symlink.",
            ),
          );
          continue;
        }

        const real = realpathSafe(entryPath);
        const insideShared =
          real &&
          sharedReal &&
          (real === sharedReal || real.startsWith(`${sharedReal}${path.sep}`));
        const matchesSharedEntry =
          real &&
          sharedEntries.some(
            (sharedEntry) =>
              realpathSafe(path.join(sharedDir, sharedEntry.name)) === real,
          );
        const pointsToShared = Boolean(insideShared || matchesSharedEntry);

        if (pointsToShared) {
          if (!target.isShared && target.coScan) {
            findings.push(
              finding(
                severity,
                "duplicate-skill-symlink",
                entryPath,
                null,
                `Skill symlink duplicates a shared entry in ${SHARED_DIR}.`,
                "Remove the client-local symlink and rely on the shared skills directory.",
              ),
            );
          }
          continue;
        }

        if (!resolved.isDirectory()) continue;
      } else if (entryStat.isDirectory()) {
        isRealDirectory = true;
      } else {
        continue;
      }

      if (isRealDirectory && !target.isShared) {
        const sharedEntry = lstatSafe(path.join(sharedDir, entry.name));
        if (sharedEntry && sharedEntry.isDirectory() && !sharedEntry.isSymbolicLink()) {
          findings.push(
            finding(
              severity,
              "duplicate-skill-copy",
              entryPath,
              null,
              `Skill directory duplicates a separate real directory in ${SHARED_DIR}.`,
              "Keep one canonical copy and link or remove the divergent duplicate.",
            ),
          );
        }

        if (
          !allowSkills.has(entry.name) &&
          !containsSkillMd(entryPath) &&
          containsScripts(entryPath)
        ) {
          findings.push(
            finding(
              severity,
              "non-skill-script-dir",
              entryPath,
              null,
              "Directory inside a skills root has scripts but no SKILL.md.",
              "Move hook/script folders outside the skills root or add a proper SKILL.md.",
            ),
          );
        }
      }

      const skillFile = path.join(entryPath, "SKILL.md");
      if (!statSafe(skillFile)) continue;
      if (allowSkills.has(entry.name)) continue;

      const content = readTextFile(skillFile);
      if (content === null) continue;
      const lines = content.replace(/\r\n/g, "\n").split("\n").slice(0, 40);

      for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index];
        const reasons = [];

        const pathMatch = line.match(WORKSPACE_PATH_RE);
        if (pathMatch) reasons.push(`hardcoded project path "${pathMatch[0]}"`);

        if (siblingMatchers.some((re) => re.test(line))) {
          reasons.push("sibling repository name");
        }

        const cue = line.match(REPO_CUE_RE);
        if (cue) reasons.push(`single-repo workflow cue "${cue[0]}"`);

        if (reasons.length > 0) {
          findings.push(
            finding(
              severity,
              "repo-scoped-skill-leak",
              skillFile,
              index + 1,
              `Skill "${entry.name}" contains ${reasons.join(", ")}.`,
              "Generalize the skill or move it into the owning repository; allowlist it only if intentional.",
            ),
          );
        }
      }
    }
  }

  return findings;
}
