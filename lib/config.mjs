import path from "node:path";
import { readTextResult } from "./utils/fs.mjs";

export const VERSION = "0.2.4";

export const RULE_IDS = [
  "SG-DOC-01",
  "SG-DOC-02",
  "SG-DOC-03",
  "SG-DOC-04",
  "SG-DOC-05",
  "SG-DOC-06",
];

export const RULE_SCOPES = {
  "SG-DOC-01": "host",
  "SG-DOC-02": "host",
  "SG-DOC-03": "repo",
  "SG-DOC-04": "host",
  "SG-DOC-05": "repo",
  "SG-DOC-06": "repo",
};

const ALLOWED_RUNTIMES = new Set(["node", "bun", "deno"]);
const ALLOWED_SEVERITIES = new Set(["FAIL", "WARN"]);

function ruleDefaults() {
  return {
    "SG-DOC-01": {
      enabled: true,
      severity: "WARN",
      severityExplicit: false,
      allowlistPatterns: [],
      domainLeakPatterns: [],
    },
    "SG-DOC-02": {
      enabled: true,
      severity: "WARN",
      severityExplicit: false,
      allowlistSkills: [],
    },
    "SG-DOC-03": {
      enabled: true,
      severity: "WARN",
      severityExplicit: false,
    },
    "SG-DOC-04": {
      enabled: true,
      severity: "FAIL",
      severityExplicit: false,
    },
    "SG-DOC-05": {
      enabled: true,
      severity: "WARN",
      severityExplicit: false,
    },
    "SG-DOC-06": {
      enabled: true,
      severity: "WARN",
      severityExplicit: false,
    },
  };
}

export function defaultConfig() {
  return {
    allowedRuntimes: ["node"],
    // Distinguishes the guess below from a list the user wrote down. Only the
    // guess may be completed from the runtimes a repository declares on disk.
    allowedRuntimesExplicit: false,
    ignorePaths: [],
    summaryFiles: ["SUMMARY.md", "PROJECT-SUMMARY.md", "项目摘要.md"],
    budgets: {
      agentsMaxLines: 200,
      handoffMaxLines: 150,
      summaryMaxLines: 500,
      summaryMaxBytes: 25600,
      summaryFailBytes: 102400,
    },
    rules: ruleDefaults(),
  };
}

export class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "ConfigError";
  }
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function assertStringArray(value, label) {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw new ConfigError(`${label} must be an array of strings`);
  }
}

function assertRegexList(value, label) {
  assertStringArray(value, label);
  for (const pattern of value) {
    try {
      new RegExp(pattern);
    } catch {
      throw new ConfigError(`invalid regex in ${label}: ${pattern}`);
    }
  }
}

function assertRelativePath(value, label) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ConfigError(`${label} must contain non-empty relative path strings`);
  }
  if (path.isAbsolute(value) || value.split(/[\\/]+/).includes("..")) {
    throw new ConfigError(`${label} must contain relative paths only`);
  }
}

function mergeConfig(raw) {
  if (!isPlainObject(raw)) {
    throw new ConfigError("config root must be a JSON object");
  }

  const config = defaultConfig();

  if (raw.allowedRuntimes !== undefined) {
    assertStringArray(raw.allowedRuntimes, "allowedRuntimes");
    for (const runtime of raw.allowedRuntimes) {
      if (!ALLOWED_RUNTIMES.has(runtime)) {
        throw new ConfigError(`allowedRuntimes contains unsupported runtime: ${runtime}`);
      }
    }
    config.allowedRuntimes = [...raw.allowedRuntimes];
    config.allowedRuntimesExplicit = true;
  }

  if (raw.ignorePaths !== undefined) {
    if (!Array.isArray(raw.ignorePaths)) {
      throw new ConfigError("ignorePaths must be an array");
    }
    for (const ignored of raw.ignorePaths) assertRelativePath(ignored, "ignorePaths");
    config.ignorePaths = [...raw.ignorePaths];
  }

  if (raw.summaryFiles !== undefined) {
    assertStringArray(raw.summaryFiles, "summaryFiles");
    for (const name of raw.summaryFiles) {
      assertRelativePath(name, "summaryFiles");
    }
    config.summaryFiles = [...raw.summaryFiles];
  }

  if (raw.budgets !== undefined) {
    if (!isPlainObject(raw.budgets)) {
      throw new ConfigError("budgets must be an object");
    }
    for (const [key, value] of Object.entries(raw.budgets)) {
      if (!Object.hasOwn(config.budgets, key)) continue;
      if (!Number.isInteger(value) || value <= 0) {
        throw new ConfigError(`budgets.${key} must be a positive integer`);
      }
      config.budgets[key] = value;
    }
    if (config.budgets.summaryFailBytes < config.budgets.summaryMaxBytes) {
      throw new ConfigError("budgets.summaryFailBytes must be >= budgets.summaryMaxBytes");
    }
  }

  if (raw.rules !== undefined) {
    if (!isPlainObject(raw.rules)) {
      throw new ConfigError("rules must be an object");
    }
    for (const [ruleId, ruleConfig] of Object.entries(raw.rules)) {
      if (!Object.hasOwn(config.rules, ruleId)) continue;
      if (!isPlainObject(ruleConfig)) {
        throw new ConfigError(`rules.${ruleId} must be an object`);
      }
      const target = config.rules[ruleId];

      if (ruleConfig.enabled !== undefined) {
        if (typeof ruleConfig.enabled !== "boolean") {
          throw new ConfigError(`rules.${ruleId}.enabled must be a boolean`);
        }
        target.enabled = ruleConfig.enabled;
      }

      if (ruleConfig.severity !== undefined) {
        if (!ALLOWED_SEVERITIES.has(ruleConfig.severity)) {
          throw new ConfigError(`rules.${ruleId}.severity must be FAIL or WARN`);
        }
        target.severity = ruleConfig.severity;
        target.severityExplicit = true;
      }

      if (ruleConfig.allowlistPatterns !== undefined) {
        assertRegexList(ruleConfig.allowlistPatterns, `rules.${ruleId}.allowlistPatterns`);
        target.allowlistPatterns = [...ruleConfig.allowlistPatterns];
      }

      if (ruleConfig.domainLeakPatterns !== undefined) {
        assertRegexList(ruleConfig.domainLeakPatterns, `rules.${ruleId}.domainLeakPatterns`);
        target.domainLeakPatterns = [...ruleConfig.domainLeakPatterns];
      }

      if (ruleConfig.allowlistSkills !== undefined) {
        assertStringArray(ruleConfig.allowlistSkills, `rules.${ruleId}.allowlistSkills`);
        target.allowlistSkills = [...ruleConfig.allowlistSkills];
      }
    }
  }

  return config;
}

export function loadConfig({ targetDir, repoRoot, configPath }) {
  const explicit = typeof configPath === "string" && configPath.length > 0;
  const file = explicit
    ? path.resolve(configPath)
    : path.join(repoRoot ?? targetDir, ".shiftgate.json");

  let raw = {};
  const { text, error } = readTextResult(file);
  if (!error) {
    try {
      raw = JSON.parse(text);
    } catch {
      throw new ConfigError(`invalid JSON in config: ${file}`);
    }
  } else if (error !== "not found") {
    throw new ConfigError(`cannot read config: ${file} (${error})`);
  } else if (explicit) {
    throw new ConfigError(`config file not found: ${file}`);
  }

  return mergeConfig(raw);
}

export { mergeConfig };
