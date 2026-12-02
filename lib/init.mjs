import fs from "node:fs";
import path from "node:path";
import {
  HANDOFF_MARKER,
  detectEol,
  formatTimestamp,
} from "./handoff.mjs";

const TEMPLATE_DIR = path.join(import.meta.dirname, "..", "templates");
const { O_NOFOLLOW, O_NONBLOCK, O_RDONLY, O_WRONLY, W_OK } = fs.constants;

function readTemplate(name) {
  return fs.readFileSync(path.join(TEMPLATE_DIR, name), "utf8");
}

export function renderHandoff(targetDir, now = new Date()) {
  const project = path.basename(targetDir) || "project";
  return readTemplate("HANDOFF.md")
    .replaceAll("{{NOW}}", () => formatTimestamp(now))
    .replaceAll("{{PROJECT}}", () => project);
}

// Appended to an existing AGENTS.md: the block keeps its single leading blank
// line and uses the line ending of the file's last line.
export function renderAgentsAppend(existingText) {
  const eol = detectEol(existingText);
  return readTemplate("agents-section.md").replace(/\r?\n/g, eol);
}

export function renderAgentsNew() {
  return readTemplate("agents-section.md").replace(/^\r?\n/, "");
}

function inspectDestination(root, name) {
  const file = path.join(root, name);
  const entry = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!entry) return { file, resolved: file };

  let resolved = file;
  if (entry.isSymbolicLink()) {
    try {
      resolved = fs.realpathSync(file);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      throw new Error(`refusing ${file}: dangling symlink`);
    }
    const relative = path.relative(root, resolved);
    if (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
      throw new Error(`refusing ${file}: symlink resolves outside target directory`);
    }
  }
  const stat = fs.statSync(resolved);
  if (!stat.isFile()) throw new Error(`refusing ${file}: not a regular file`);
  return { file, resolved, stat };
}

function isSameFile(first, second) {
  return first.dev === second.dev && first.ino === second.ino;
}

function withExistingFile(destination, mode, operation) {
  const fd = fs.openSync(destination.resolved, mode | O_NOFOLLOW | O_NONBLOCK);
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || !isSameFile(stat, destination.stat)) {
      throw new Error(`destination changed: ${destination.file}`);
    }
    return operation(fd);
  } finally {
    fs.closeSync(fd);
  }
}

function readExisting(destination) {
  return destination.stat ? withExistingFile(destination, O_RDONLY, (fd) => fs.readFileSync(fd)) : null;
}

function writeExisting(destination, content) {
  withExistingFile(destination, O_WRONLY, (fd) => {
    fs.writeFileSync(fd, content);
    fs.ftruncateSync(fd, Buffer.byteLength(content));
  });
}

function hasUtf16Or32Bom(bytes) {
  const prefix = bytes.toString("hex", 0, 4);
  return prefix.startsWith("fffe") || prefix.startsWith("feff") || prefix === "0000feff";
}

export function runInit({ targetDir, dryRun = false, force = false } = {}) {
  let stat;
  try {
    stat = fs.statSync(targetDir);
  } catch {
    stat = null;
  }
  if (!stat || !stat.isDirectory()) {
    return {
      exitCode: 2,
      stderr: `shiftgate: target directory does not exist: ${targetDir}\n`,
      stdout: "",
    };
  }

  let handoff;
  let createdHandoff;
  try {
    const root = fs.realpathSync(targetDir);
    handoff = inspectDestination(root, "HANDOFF.md");
    if (handoff.stat && !force) {
      throw new Error(`refusing to overwrite ${handoff.file} (use --force)`);
    }
    const agents = inspectDestination(root, "AGENTS.md");
    if (handoff.stat && agents.stat && isSameFile(handoff.stat, agents.stat)) {
      throw new Error("HANDOFF.md and AGENTS.md resolve to the same file");
    }
    const agentsBytes = readExisting(agents);
    if (agentsBytes && hasUtf16Or32Bom(agentsBytes)) {
      throw new Error(`refusing ${agents.file}: UTF-16 or UTF-32 BOM`);
    }

    const existing = readExisting(handoff) ?? agentsBytes;
    const eol = existing === null ? "\n" : detectEol(existing);
    const handoffContent = renderHandoff(root).replace(/\r?\n/g, eol);
    let agentsContent = null;
    const agentsNote = "already contains the shiftgate:handoff marker; no change";
    if (!agentsBytes) {
      agentsContent = Buffer.from(renderAgentsNew());
    } else if (!agentsBytes.includes(HANDOFF_MARKER)) {
      agentsContent = Buffer.concat([agentsBytes, Buffer.from(renderAgentsAppend(agentsBytes))]);
    }
    fs.accessSync(handoff.stat ? handoff.resolved : root, W_OK);
    if (agentsContent) fs.accessSync(agents.stat ? agents.resolved : root, W_OK);

    if (dryRun) {
      let output = `[dry-run] would write ${handoff.file}\n${handoffContent}`;
      output += agentsContent
        ? `[dry-run] would write ${agents.file}\n${agentsContent}`
        : `[dry-run] ${agents.file}: ${agentsNote}\n`;
      return { exitCode: 0, stdout: output, stderr: "" };
    }

    if (handoff.stat) {
      writeExisting(handoff, handoffContent);
    } else {
      const fd = fs.openSync(handoff.file, "wx");
      try {
        createdHandoff = fs.fstatSync(fd);
        fs.writeFileSync(fd, handoffContent);
      } finally {
        fs.closeSync(fd);
      }
    }

    let output = `wrote ${handoff.file}\n`;
    if (agentsContent) {
      if (agents.stat) writeExisting(agents, agentsContent);
      else fs.writeFileSync(agents.file, agentsContent, { flag: "wx" });
      output += `wrote ${agents.file}\n`;
    } else {
      output += `${agents.file}: ${agentsNote}\n`;
    }
    output += "Hint: use --dry-run next time to preview writes.\n";
    return { exitCode: 0, stdout: output, stderr: "" };
  } catch (error) {
    let stderr = `shiftgate: ${error.message}\n`;
    if (createdHandoff) {
      try {
        const current = fs.lstatSync(handoff.file, { throwIfNoEntry: false });
        if (current && isSameFile(current, createdHandoff)) fs.unlinkSync(handoff.file);
      } catch (rollbackError) {
        stderr += `shiftgate: could not roll back ${handoff.file}: ${rollbackError.message}\n`;
      }
    }
    return { exitCode: 1, stdout: "", stderr };
  }
}
