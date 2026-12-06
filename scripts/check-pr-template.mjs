#!/usr/bin/env node
// Checks that a pull request body keeps the required sections of
// .github/pull_request_template.md and that none of them is left blank.
//
// Input: the PR body is read from the PR_BODY environment variable.
// Sections are matched case-insensitively as ATX headings of any level
// (e.g. `## Summary`). A section is blank when it contains no text after
// stripping HTML comments and whitespace.

const REQUIRED_SECTIONS = ["Summary", "Issue", "Validation", "Risk and security", "Checklist"];

const body = process.env.PR_BODY ?? "";
const lines = body.replace(/<!--[\s\S]*?-->/g, "").split("\n");

const headingIndex = new Map();
lines.forEach((line, index) => {
  const match = line.match(/^#{1,6}\s+(.+?)\s*#*\s*$/);
  if (!match) return;
  const text = match[1].trim().replace(/:$/, "").toLowerCase();
  if (!headingIndex.has(text)) headingIndex.set(text, index);
});

const missing = [];
const blank = [];

for (const section of REQUIRED_SECTIONS) {
  const start = headingIndex.get(section.toLowerCase());
  if (start === undefined) {
    missing.push(section);
    continue;
  }
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^#{1,6}\s/.test(lines[i])) {
      end = i;
      break;
    }
  }
  const content = lines
    .slice(start + 1, end)
    .join("\n")
    .trim();
  if (content === "") blank.push(section);
}

if (missing.length === 0 && blank.length === 0) {
  console.log("PR body keeps all required template sections.");
  process.exit(0);
}

if (missing.length > 0) {
  console.error(`Missing required section(s): ${missing.join(", ")}`);
}
if (blank.length > 0) {
  console.error(`Section(s) left blank: ${blank.join(", ")}`);
}
console.error(
  "Keep the sections from .github/pull_request_template.md (" +
    REQUIRED_SECTIONS.join(", ") +
    ") and fill in each one.",
);
process.exit(1);
