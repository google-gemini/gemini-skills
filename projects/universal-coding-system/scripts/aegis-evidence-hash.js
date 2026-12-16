import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const files = [
  "src/security/audit-evidence.js",
  "schemas/agentic-audit-event.schema.json",
  "tests/aegis-audit-evidence.test.js"
];

for (const path of files) {
  const digest = createHash("sha256").update(readFileSync(path)).digest("hex");
  const line = `${digest}  projects/universal-coding-system/${path}`;
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const fs = await import("node:fs");
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, line + "\n");
  }
}
