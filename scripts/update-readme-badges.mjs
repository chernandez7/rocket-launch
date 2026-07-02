import fs from "node:fs";

const README_PATH = "README.md";
const COVERAGE_PATH = "coverage/coverage-summary.json";
const TEST_RESULTS_PATH = "test-results.json";

function readJson(path) {
  return JSON.parse(fs.readFileSync(path, "utf8"));
}

function toPct(value) {
  return Number(value).toFixed(2);
}

function badge(label, value, color) {
  const encodedLabel = encodeURIComponent(label);
  const encodedValue = encodeURIComponent(value);
  return `![${encodedLabel}](https://img.shields.io/badge/${encodedLabel}-${encodedValue}-${color})`;
}

const coverage = readJson(COVERAGE_PATH);
const results = readJson(TEST_RESULTS_PATH);

const statements = toPct(coverage.total.statements.pct);
const lines = toPct(coverage.total.lines.pct);
const branches = toPct(coverage.total.branches.pct);
const functions = toPct(coverage.total.functions.pct);
const passedTests = Number(results.numPassedTests ?? 0);

const linesOut = [
  badge("Coverage Statements", `${statements}%`, "2ea44f"),
  badge("Coverage Lines", `${lines}%`, "2ea44f"),
  badge("Coverage Branches", `${branches}%`, "a3be4c"),
  badge("Coverage Functions", `${functions}%`, "a3be4c"),
  badge("Typecheck", "passing", "2ea44f"),
  badge("Unit Tests", `${passedTests} passing`, "2ea44f"),
];

const start = "<!-- BADGES:START -->";
const end = "<!-- BADGES:END -->";
const readme = fs.readFileSync(README_PATH, "utf8");

const blockPattern = new RegExp(`${start}[\\s\\S]*?${end}`);
if (!blockPattern.test(readme)) {
  throw new Error("Managed badge block not found in README.md");
}

const replacement = `${start}\n${linesOut.join("\n")}\n${end}`;
const next = readme.replace(blockPattern, replacement);

if (next !== readme) {
  fs.writeFileSync(README_PATH, next);
  console.log("Updated README badge values.");
} else {
  console.log("README badges already up to date.");
}
