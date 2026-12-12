// Runs the build command given as arguments, passes its output through as it
// comes, and fails when any whole line of either stream is a warning: a
// Next.js `⚠` line, a Node.js `(node:N) [CODE] …Warning:` line or an `npm warn` line.
// A warning nobody accepted would otherwise pass unread until the next major
// version removes what it announced.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";

const WARNING_PATTERNS = [
  /⚠/u,
  /\(node:\d+\) (?:\[[A-Z0-9_]+\] )?\w*Warning:/u,
  /^\s*npm warn\b/iu,
];

export function isWarningLine(line) {
  return WARNING_PATTERNS.some((pattern) => pattern.test(line));
}

function watch(stream, target, warnings) {
  stream.on("data", (chunk) => target.write(chunk));
  const lines = createInterface({ input: stream, crlfDelay: Infinity });
  lines.on("line", (line) => {
    if (isWarningLine(line)) warnings.push(line);
  });
  return new Promise((resolve) => lines.on("close", resolve));
}

function report(warnings) {
  process.stderr.write(
    `\nThe build printed ${warnings.length} warning line(s) nobody accepted:\n` +
      warnings.map((line) => `  ${line}\n`).join("") +
      "A Turbopack issue is accepted only in `turbopack.ignoreIssue` in " +
      "projects/marketing/next.config.ts, with a comment giving its text, why it is " +
      "accepted and what would lift it; any other warning is fixed or worked round " +
      "in the build step.\n",
  );
}

async function main([command, ...args]) {
  const child = spawn(command, args, { stdio: ["inherit", "pipe", "pipe"] });
  const warnings = [];
  const exited = new Promise((resolve) => child.on("close", (code) => resolve(code)));
  const [code] = await Promise.all([
    exited,
    watch(child.stdout, process.stdout, warnings),
    watch(child.stderr, process.stderr, warnings),
  ]);
  if (code !== 0) return code ?? 1;
  if (warnings.length === 0) return 0;
  report(warnings);
  return 1;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2));
}
