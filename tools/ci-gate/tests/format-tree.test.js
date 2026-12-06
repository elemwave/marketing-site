import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { ROOT, sh } from "./sh.js";

/**
 * Runs scripts/format-tree.sh against the real Prettier CLI in a throwaway
 * tree, so its use of Prettier's exit codes and output is observed directly.
 * The tree holds a copy of the script, the repository's Prettier configuration
 * and a link to the app workspace's installed packages, which is where the
 * script looks for Prettier.
 */
const SCRIPT = path.join(ROOT, "scripts/format-tree.sh");
const CONFIG = path.join(ROOT, ".prettierrc.json");
const NODE_MODULES = path.join(ROOT, "projects/marketing/node_modules");
const PRETTIER = "projects/marketing/node_modules/.bin/prettier";
const USAGE = "Usage: sh scripts/format-tree.sh --write | --check";
const NOT_INSTALLED =
  "Prettier is not installed in projects/marketing/node_modules: run make deps-workspace";

// Each case starts Prettier up to three times; under the coverage run's load
// that takes longer than the default five seconds.
const PRETTIER_CASE_TIMEOUT_MS = 60_000;

const MISFORMATTED = "const  x = {a:1}\n";
const FORMATTED = "const x = { a: 1 };\n";

// The member chain of projects/marketing/e2e/partnerships.spec.ts as it stood
// before the first reformat: Prettier 3.10.2 lays it out in two passes, not one.
const TWO_PASS = `async function f(page) {
  const marks = await page
    .locator("img")
    .evaluateAll((images) =>
      images.map((image) => ({ src: image.getAttribute("src") ?? "", alt: image.getAttribute("alt") ?? "" })),
    );
}
`;

let trees = [];

/** A throwaway tree holding the script, the configuration and, unless told otherwise, the installed packages. */
function tree({ installed = true } = {}) {
  expect(existsSync(SCRIPT)).toBe(true);
  expect(existsSync(CONFIG)).toBe(true);
  const dir = mkdtempSync(path.join(tmpdir(), "format-tree-"));
  trees.push(dir);
  mkdirSync(path.join(dir, "scripts"));
  copyFileSync(SCRIPT, path.join(dir, "scripts/format-tree.sh"));
  copyFileSync(CONFIG, path.join(dir, ".prettierrc.json"));
  mkdirSync(path.join(dir, "projects/marketing"), { recursive: true });
  if (installed) {
    symlinkSync(NODE_MODULES, path.join(dir, "projects/marketing/node_modules"));
  }
  return dir;
}

function write(dir, file, text) {
  writeFileSync(path.join(dir, file), text);
}

function read(dir, file) {
  return readFileSync(path.join(dir, file), "utf8");
}

/**
 * Runs the script from somewhere other than the tree, as make does from the
 * repository root. `output` is both streams with colour codes removed, so
 * Prettier's `[warn]` reads the same whether or not the caller's environment
 * forces colour.
 */
function format(dir, mode = "") {
  const result = sh(`sh '${path.join(dir, "scripts/format-tree.sh")}' ${mode}`, { cwd: tmpdir() });
  return { ...result, output: stripVTControlCharacters(`${result.stdout}${result.stderr}`) };
}

afterEach(() => {
  for (const dir of trees) rmSync(dir, { recursive: true, force: true });
  trees = [];
});

describe("the format script", { timeout: PRETTIER_CASE_TIMEOUT_MS }, () => {
  it("--write rewrites a misformatted file, names it and exits 0", () => {
    const dir = tree();
    write(dir, "a.ts", MISFORMATTED);

    const run = format(dir, "--write");

    expect(run.status).toBe(0);
    expect(run.stdout).toBe("Formatted 1 file(s):\na.ts\n");
    expect(read(dir, "a.ts")).toBe(FORMATTED);
  });

  it("--write run again says it changed no file and leaves the bytes as the first run left them", () => {
    const dir = tree();
    write(dir, "a.ts", MISFORMATTED);
    format(dir, "--write");
    const first = read(dir, "a.ts");

    const again = format(dir, "--write");

    expect(again.status).toBe(0);
    expect(again.stdout).toBe("Formatter changed no file.\n");
    expect(read(dir, "a.ts")).toBe(first);
  });

  it("--write leaves a file Prettier needs two passes for at a fixed point after one run", () => {
    const probe = tree();
    write(probe, "chain.ts", TWO_PASS);
    const direct = () => sh(`${PRETTIER} --write --list-different chain.ts`, { cwd: probe });
    expect(direct().stdout).toBe("chain.ts\n");
    expect(direct().stdout).toBe("chain.ts\n");

    const dir = tree();
    write(dir, "chain.ts", TWO_PASS);
    const run = format(dir, "--write");

    expect(run.status).toBe(0);
    expect(run.stdout).toBe("Formatted 1 file(s):\nchain.ts\n");
    expect(sh(`${PRETTIER} --check chain.ts`, { cwd: dir }).status).toBe(0);
  });

  it("--write keeps the line breaks inside a Markdown paragraph", () => {
    const dir = tree();
    write(
      dir,
      "notes.md",
      "# Notes\n\nOne sentence on its own line.\nAnother sentence on the next.\n",
    );

    const run = format(dir, "--write");

    expect(run.status).toBe(0);
    expect(read(dir, "notes.md")).toBe(
      "# Notes\n\nOne sentence on its own line.\nAnother sentence on the next.\n",
    );
  });

  it("fails in both modes on a file it cannot parse, naming the file", () => {
    const dir = tree();
    write(dir, "broken.ts", "const x = ;\n");

    for (const mode of ["--write", "--check"]) {
      const run = format(dir, mode);
      expect({ mode, failed: run.status !== 0 }).toEqual({ mode, failed: true });
      expect(run.output).toMatch(/broken\.ts/);
    }
    expect(format(dir, "--write").stderr).toMatch(/^Formatting failed: Prettier exited 2\.$/m);
    expect(read(dir, "broken.ts")).toBe("const x = ;\n");
  });

  it("--write names the files it rewrote when it then fails on one it cannot parse", () => {
    const dir = tree();
    write(dir, "a.ts", MISFORMATTED);
    write(dir, "b.ts", "const x = ;\n");

    const run = format(dir, "--write");

    expect(run.status).toBe(2);
    expect(run.stdout).toBe("Formatted 1 file(s):\na.ts\n");
    expect(run.stderr).toMatch(/^Formatting failed: Prettier exited 2\.$/m);
    expect(run.output).toMatch(/b\.ts/);
    expect(read(dir, "a.ts")).toBe(FORMATTED);
  });

  it("--check names an unformatted file, fails and changes nothing, with the same verdict twice", () => {
    const dir = tree();
    write(dir, "a.ts", MISFORMATTED);

    const first = format(dir, "--check");
    const second = format(dir, "--check");

    expect(first.status).toBe(1);
    expect(first.output).toMatch(/\[warn\] a\.ts/);
    expect(read(dir, "a.ts")).toBe(MISFORMATTED);
    expect(second.status).toBe(first.status);
    expect(second.output).toBe(first.output);
  });

  // The script names no ignore file, so Prettier reads the root .gitignore
  // beside .prettierignore and untracked output is never laid out.
  it("leaves alone in both modes untracked output the .gitignore names, beside the one ignore file", () => {
    const dir = tree();
    copyFileSync(path.join(ROOT, ".prettierignore"), path.join(dir, ".prettierignore"));
    write(dir, ".gitignore", "/out/\n");
    mkdirSync(path.join(dir, "out"));
    write(dir, "out/x.ts", MISFORMATTED);
    write(dir, "a.ts", MISFORMATTED);

    const check = format(dir, "--check");
    // The control first: the file beside the output is checked and named.
    expect(check.output).toMatch(/\[warn\] a\.ts/);
    expect(check.output).not.toMatch(/out\/x\.ts/);

    const run = format(dir, "--write");
    expect(run.stdout).toBe("Formatted 1 file(s):\na.ts\n");
    expect(read(dir, "out/x.ts")).toBe(MISFORMATTED);
  });

  it("--check passes on a formatted tree and changes nothing", () => {
    const dir = tree();
    write(dir, "a.ts", FORMATTED);

    const run = format(dir, "--check");

    expect(run.status).toBe(0);
    expect(read(dir, "a.ts")).toBe(FORMATTED);
  });

  it("fails in both modes when Prettier is not installed, saying so", () => {
    const dir = tree({ installed: false });
    write(dir, "a.ts", MISFORMATTED);

    for (const mode of ["--write", "--check"]) {
      const run = format(dir, mode);
      expect({ mode, status: run.status }).toEqual({ mode, status: 1 });
      expect(run.stderr).toBe(`${NOT_INSTALLED}\n`);
    }
    expect(read(dir, "a.ts")).toBe(MISFORMATTED);
  });

  it("--write fails, naming the files, when Prettier still changes them on the third pass", () => {
    const dir = tree({ installed: false });
    mkdirSync(path.join(dir, "projects/marketing/node_modules/.bin"), { recursive: true });
    const stub = path.join(dir, PRETTIER);
    writeFileSync(stub, "#!/bin/sh\necho a.ts\nexit 0\n");
    chmodSync(stub, 0o755);

    const run = format(dir, "--write");

    expect(run.status).toBe(1);
    expect(run.output).toMatch(/Prettier did not settle after 3 passes/);
    expect(run.output).toMatch(/^a\.ts$/m);
  });

  it("--write names the files the first passes rewrote when the third pass fails", () => {
    const dir = tree({ installed: false });
    mkdirSync(path.join(dir, "projects/marketing/node_modules/.bin"), { recursive: true });
    const stub = path.join(dir, PRETTIER);
    // Rewrites a.ts on the first pass, b.ts on the second, and still reports c.ts on the third.
    writeFileSync(
      stub,
      `#!/bin/sh
count="$(cat count 2>/dev/null || echo 0)"
count=$((count + 1))
echo "$count" > count
case "$count" in
    1) echo a.ts ;;
    2) echo b.ts ;;
    *) echo c.ts ;;
esac
exit 0
`,
    );
    chmodSync(stub, 0o755);

    const run = format(dir, "--write");

    expect(run.status).toBe(1);
    expect(run.stdout).toBe("Formatted 3 file(s):\na.ts\nb.ts\nc.ts\n");
    expect(run.stderr).toMatch(/Prettier did not settle after 3 passes/);
  });

  it("prints its usage and exits 2, changing nothing, when run with no mode", () => {
    const dir = tree();
    write(dir, "a.ts", MISFORMATTED);

    const run = format(dir);

    expect(run.status).toBe(2);
    expect(run.stderr).toBe(`${USAGE}\n`);
    expect(read(dir, "a.ts")).toBe(MISFORMATTED);
  });

  it("prints its usage and exits 2, changing nothing, when run with an unknown mode", () => {
    const dir = tree();
    write(dir, "a.ts", MISFORMATTED);

    const run = format(dir, "--fix");

    expect(run.status).toBe(2);
    expect(run.stderr).toBe(`${USAGE}\n`);
    expect(read(dir, "a.ts")).toBe(MISFORMATTED);
  });
});
