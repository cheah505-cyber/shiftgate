import path from "node:path";
import {
  isDirectory,
  readTextFile,
  statSafe,
  walkFiles,
} from "../utils/fs.mjs";

export const id = "SG-DOC-04";
export const scope = "host";

const MCP_CONFIG_FILES = [
  ".claude/settings.json",
  ".claude.json",
  ".gemini/settings.json",
  ".config/opencode/opencode.json",
];

const AGENT_GITIGNORE_PATTERNS = [
  ".claude/worktrees/",
  ".claude/settings.local.json",
  ".serena/",
  ".zcode/",
  ".opencode/node_modules/",
  ".cursor/worktrees/",
];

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

function checkCodexMemories(home, findings) {
  const file = path.join(home, ".codex/config.toml");
  const content = readTextFile(file);
  if (content === null) return;

  let section = null;
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].replace(/#.*$/, "").trim();
    if (line.length === 0) continue;

    const header = line.match(/^\[([^\]]+)\]$/);
    if (header) {
      section = header[1].trim();
      continue;
    }

    if (section === "features" && /^memories\s*=\s*true$/i.test(line)) {
      findings.push(
        finding(
          "FAIL",
          "codex-global-memory-enabled",
          file,
          index + 1,
          "Codex global memories are enabled in [features].",
          "Set memories = false or scope memory storage to a repository-local path.",
        ),
      );
    }
  }
}

function checkSerenaMemories(home, findings) {
  const dir = path.join(home, ".serena/memories/global");
  if (!isDirectory(dir)) return;

  const files = walkFiles(dir);
  const populated = files.find((file) => !path.basename(file).startsWith("."));
  if (!populated) return;

  findings.push(
    finding(
      "FAIL",
      "serena-global-memory-populated",
      populated,
      null,
      "Serena global memory directory contains non-hidden files.",
      "Move memories into a project-scoped store or remove the global memory directory.",
    ),
  );
}

function collectServers(config) {
  const servers = [];
  const topLevel = config?.mcpServers;
  if (topLevel && typeof topLevel === "object" && !Array.isArray(topLevel)) {
    servers.push(...Object.entries(topLevel));
  }
  const nested = config?.mcp?.servers;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    servers.push(...Object.entries(nested));
  }
  return servers;
}

function checkMcpConfigs(home, findings) {
  for (const relPath of MCP_CONFIG_FILES) {
    if (relPath.includes(".bak")) continue;
    const file = path.join(home, relPath);
    const content = readTextFile(file);
    if (content === null) continue;

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      continue;
    }

    for (const [name, server] of collectServers(parsed)) {
      if (!server || typeof server !== "object") continue;
      const command = typeof server.command === "string" ? server.command : "";
      const args = Array.isArray(server.args)
        ? server.args.map((arg) => String(arg)).join(" ")
        : "";
      if (!`${command} ${args}`.includes("@modelcontextprotocol/server-memory")) {
        continue;
      }

      const scopedPath =
        server.env &&
        typeof server.env.MEMORY_FILE_PATH === "string" &&
        server.env.MEMORY_FILE_PATH.trim().length > 0;

      if (!scopedPath) {
        findings.push(
          finding(
            "FAIL",
            "unscoped-mcp-memory-server",
            file,
            null,
            `MCP server "${name}" uses @modelcontextprotocol/server-memory without a scoped env.MEMORY_FILE_PATH.`,
            "Set env.MEMORY_FILE_PATH to a repository-local memory file or remove the global memory server.",
          ),
        );
      }
    }
  }
}

function checkGlobalGitignore(ctx, findings) {
  const file = ctx.gitExcludesFile;
  if (!file) {
    findings.push(
      finding(
        "WARN",
        "missing-global-gitignore",
        null,
        null,
        "No global git exclude file is configured or present.",
        "Create ~/.config/git/ignore and point core.excludesFile at it.",
      ),
    );
    return;
  }

  const st = statSafe(file);
  const content = st && st.isFile() ? readTextFile(file) : null;
  if (content === null) {
    findings.push(
      finding(
        "WARN",
        "missing-global-gitignore",
        file,
        null,
        "Configured global git exclude file is missing or unreadable.",
        "Create the exclude file or fix core.excludesFile.",
      ),
    );
    return;
  }

  const hasLocalPattern = content.includes("*.local.md");
  const hasAgentPattern = AGENT_GITIGNORE_PATTERNS.some((pattern) =>
    content.includes(pattern),
  );
  if (!hasLocalPattern || !hasAgentPattern) {
    findings.push(
      finding(
        "WARN",
        "incomplete-global-gitignore",
        file,
        null,
        "Global git exclude file is missing the Layer-2 baseline patterns.",
        "Add *.local.md and at least one agent-local metadata pattern (for example .claude/worktrees/ or .serena/).",
      ),
    );
  }
}

export function run(ctx) {
  const findings = [];
  checkCodexMemories(ctx.homeDir, findings);
  checkSerenaMemories(ctx.homeDir, findings);
  checkMcpConfigs(ctx.homeDir, findings);
  checkGlobalGitignore(ctx, findings);
  return findings;
}
