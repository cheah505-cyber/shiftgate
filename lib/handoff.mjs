export { readTextFile as readText } from "./utils/fs.mjs";

export const REQUIRED_FIELDS = [
  "status",
  "updated_at",
  "work_unit_id",
  "next_action",
  "acceptance",
  "last_verified_command",
];

export const STATUSES = ["ACTIVE", "PAUSED", "BLOCKED", "COMPLETE"];

export const HANDOFF_MARKER = "<!-- shiftgate:handoff -->";

function unquote(value) {
  if (value.length >= 2) {
    const first = value[0];
    const last = value[value.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return value.slice(1, -1);
    }
  }
  return value;
}

// Minimal top-level YAML frontmatter reader: key: value, one per line.
export function parseFrontmatter(content) {
  const text = content.replace(/^\uFEFF/, "");
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return { hasFrontmatter: false, fields: {}, body: text, raw: null };
  }

  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (line.trim().length === 0 || line.trimStart().startsWith("#")) continue;
    const separator = line.indexOf(":");
    if (separator <= 0) continue;
    const key = line.slice(0, separator).trim();
    if (!/^[A-Za-z0-9_-]+$/.test(key)) continue;
    fields[key] = unquote(line.slice(separator + 1).trim());
  }

  return {
    hasFrontmatter: true,
    fields,
    body: text.slice(match[0].length),
    raw: match[1],
  };
}

// Returns every level-2 heading with its offset, number (if any) and body.
export function parseSections(content) {
  const text = content.replace(/^\uFEFF/, "");
  const headings = [];
  const pattern = /^##[ \t]+(?:(\d+)[.)]?[ \t]+)?(.*)$/gm;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    headings.push({
      offset: match.index,
      number: match[1] ? Number(match[1]) : null,
      title: match[2].trim(),
      bodyStart: match.index + match[0].length,
      body: "",
    });
  }
  for (let index = 0; index < headings.length; index += 1) {
    const end =
      index + 1 < headings.length ? headings[index + 1].offset : text.length;
    headings[index].body = text.slice(headings[index].bodyStart, end);
  }
  return headings;
}

export function findSection(sections, pattern) {
  return sections.find((section) => pattern.test(section.title)) ?? null;
}

export function hasNumberedItem(text) {
  return /^\s*\d+[.)]\s+\S/m.test(text);
}

export function fencedBlocks(text) {
  const blocks = [];
  const pattern = /```[^\n\r]*\r?\n([\s\S]*?)```/g;
  let match;
  while ((match = pattern.exec(text)) !== null) blocks.push(match[1]);
  return blocks;
}

export function detectEol(text) {
  const bytes = Buffer.isBuffer(text) ? text : Buffer.from(text);
  const index = bytes.lastIndexOf(0x0a);
  return index > 0 && bytes[index - 1] === 0x0d ? "\r\n" : "\n";
}

export function formatTimestamp(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absolute = Math.abs(offsetMinutes);
  const offset = `${sign}${pad(Math.floor(absolute / 60))}:${pad(absolute % 60)}`;
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    offset
  );
}

export function verbatimSubstring(answer, value, minimum = 12) {
  if (!value) return false;
  if (value.length < minimum) return answer.includes(value);
  for (let index = 0; index + minimum <= value.length; index += 1) {
    if (answer.includes(value.slice(index, index + minimum))) return true;
  }
  return false;
}
