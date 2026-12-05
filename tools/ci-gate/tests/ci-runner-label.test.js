import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, executableLines, readRepoFile, sh } from "./sh.js";

// tools/ has no node_modules of its own, so the YAML parser comes from the
// marketing workspace, which declares it as a development dependency.
const { isAlias, parseDocument } = createRequire(
  path.join(ROOT, "projects/marketing/package.json"),
)("yaml");

/** The one GitHub-hosted runner label CI uses; the next OS bump is this and the workflows. */
export const HOSTED_RUNNER_LABEL = "ubuntu-24.04";

const ACTION = ".github/actions/select-runner/action.yml";

function ciFiles() {
  const workflows = readdirSync(path.join(ROOT, ".github/workflows"))
    .filter((file) => /\.ya?ml$/.test(file))
    .map((file) => `.github/workflows/${file}`);
  const actions = readdirSync(path.join(ROOT, ".github/actions")).map(
    (dir) => `.github/actions/${dir}/action.yml`,
  );
  return [...workflows, ...actions];
}

const SELF_HOSTED = new Set(["self", "self-hosted"]);

/** The labels one YAML scalar or flow list names, without quotes or a trailing comment. */
function scalarLabels(value) {
  const bare = value.replace(/\s+#.*$/, "").trim();
  if (bare.includes("${{")) {
    return [...bare.matchAll(/'([^']+)'|"([^"]+)"/g)].map((quoted) => quoted[1] ?? quoted[2]);
  }
  return bare
    .replace(/^\[|\]$/g, "")
    .split(",")
    .map((label) => label.trim().replace(/^(['"])(.*)\1$/, "$2"))
    .filter((label) => label !== "" && !label.startsWith("*"));
}

/**
 * Every hosted label a `runs-on` names: plain, quoted, commented, as a flow or
 * block list, as a `labels:` mapping, or as the select-runner fallback. A list
 * that names `self-hosted` targets the self-hosted fleet and names no hosted label.
 */
export function hostedLabels(text) {
  const lines = executableLines(text);
  const labels = [];
  lines.forEach((line, index) => {
    const runsOn = /^(\s*)runs-on:\s*(?:&\w+\s*)?(.*)$/.exec(line);
    if (!runsOn) return;
    let named = scalarLabels(runsOn[2]);
    if (named.length === 0) {
      const block = [];
      for (const next of lines.slice(index + 1)) {
        if (next.trim() === "") continue;
        if (next.search(/\S/) <= runsOn[1].length) break;
        block.push(
          next
            .trim()
            .replace(/^-\s*/, "")
            .replace(/^labels:\s*/, ""),
        );
      }
      named = block.flatMap(scalarLabels);
    }
    const isExpression = runsOn[2].includes("${{");
    if (!isExpression && named.some((label) => SELF_HOSTED.has(label))) return;
    labels.push(...named.filter((label) => !SELF_HOSTED.has(label)));
  });
  return labels;
}

describe("CI names one pinned GitHub-hosted runner label", () => {
  it.each(ciFiles())("%s never names ubuntu-latest", (file) => {
    expect(executableLines(readRepoFile(file)).join("\n")).not.toMatch(/ubuntu-latest/);
  });

  it.each(ciFiles())("%s names only the pinned label for hosted runners", (file) => {
    // One assertion over the whole list, so a file that names no hosted label (the
    // select-runner action has no `runs-on`) still asserts, with an empty list passing.
    const notPinned = hostedLabels(readRepoFile(file)).filter(
      (label) => label !== HOSTED_RUNNER_LABEL,
    );
    expect(notPinned).toEqual([]);
  });

  it("finds the hosted labels of the workflows, so the checks above are not vacuous", () => {
    const ci = hostedLabels(readRepoFile(".github/workflows/ci.yml"));
    expect(ci.length).toBeGreaterThanOrEqual(4);
    expect(hostedLabels(readRepoFile(".github/workflows/deploy.yml"))).toEqual([
      HOSTED_RUNNER_LABEL,
    ]);
  });

  it("refuses a workflow that names ubuntu-latest", () => {
    expect(hostedLabels("    runs-on: ubuntu-latest\n")).toEqual(["ubuntu-latest"]);
    expect(
      hostedLabels("    runs-on: &runner ${{ x == 'self' && 'self-hosted' || 'ubuntu-22.04' }}\n"),
    ).toEqual(["ubuntu-22.04"]);
  });

  it.each([
    ["a trailing comment", "    runs-on: ubuntu-22.04 # pinned\n"],
    ["double quotes", '    runs-on: "ubuntu-22.04"\n'],
    ["a flow list", "    runs-on: [ubuntu-22.04]\n"],
    ["a block list", "    runs-on:\n      - ubuntu-22.04\n    steps:\n      - run: true\n"],
    ["a labels mapping", "    runs-on:\n      labels: ubuntu-22.04\n"],
    [
      "a double-quoted fallback",
      '    runs-on: ${{ x == "self" && "self-hosted" || "ubuntu-22.04" }}\n',
    ],
  ])("sees a hosted label written with %s", (_, text) => {
    expect(hostedLabels(text)).toEqual(["ubuntu-22.04"]);
  });

  it("skips the self-hosted label and a reused anchor", () => {
    expect(hostedLabels("    runs-on: [self-hosted, linux]\n")).toEqual([]);
    expect(hostedLabels("    runs-on: *runner\n")).toEqual([]);
  });
});

/**
 * Each job whose `runs-on` names the hosted label outright, in any spelling the
 * YAML parser reads as that label (plain, quoted, a list, anchored), with the
 * comment the parser attaches above the key. A comment parted from the key by a
 * blank line ends in a newline and is not read as sitting beside it.
 */
export function hostedPins(text) {
  const jobs = parseDocument(text).get("jobs", true);
  return jobs.items.flatMap((job) => {
    const index = job.value.items.findIndex((pair) => pair.key.value === "runs-on");
    if (index < 0 || isAlias(job.value.items[index].value)) return [];
    const { key, value } = job.value.items[index];
    if (![value.toJSON()].flat().includes(HOSTED_RUNNER_LABEL)) return [];
    const reason = key.commentBefore ?? (index === 0 ? job.value.commentBefore : undefined);
    return [
      {
        job: job.key.value,
        line: text.slice(0, key.range[0]).split("\n").length,
        reason: reason?.endsWith("\n") ? undefined : reason?.trim() || undefined,
      },
    ];
  });
}

describe("a job pinned to GitHub-hosted runners says why", () => {
  const workflows = ciFiles().filter((file) => file.startsWith(".github/workflows/"));

  it.each(workflows)("%s has a comment directly above each pinned runs-on", (file) => {
    for (const pin of hostedPins(readRepoFile(file))) {
      expect(pin.reason, `${file}:${pin.line} (${pin.job})`).toBeTruthy();
    }
  });

  it("finds the pinned jobs of both workflows, so the check above is not vacuous", () => {
    expect(hostedPins(readRepoFile(".github/workflows/ci.yml")).length).toBeGreaterThanOrEqual(3);
    expect(hostedPins(readRepoFile(".github/workflows/deploy.yml"))).toHaveLength(1);
  });

  it.each([
    ["a plain value", "runs-on: ubuntu-24.04"],
    ["double quotes", 'runs-on: "ubuntu-24.04"'],
    ["single quotes", "runs-on: 'ubuntu-24.04'"],
    ["a flow list", "runs-on: [ubuntu-24.04]"],
    ["a block list", "runs-on:\n      - ubuntu-24.04"],
    ["an anchor", "runs-on: &runner ubuntu-24.04"],
    ["a trailing comment", "runs-on: ubuntu-24.04 # pinned"],
  ])("sees a pin written with %s, with a comment above it and without", (_, runsOn) => {
    const bare = hostedPins(`jobs:\n  job:\n    name: Job\n    ${runsOn}\n`);
    expect(bare.map((pin) => pin.job)).toEqual(["job"]);
    expect(bare[0].reason).toBeUndefined();
    const [commented] = hostedPins(`jobs:\n  job:\n    name: Job\n    # why\n    ${runsOn}\n`);
    expect(commented.reason).toBe("why");
  });

  it("reads a comment above a first key, and refuses one parted by a blank line", () => {
    const [first] = hostedPins("jobs:\n  job:\n    # why\n    runs-on: ubuntu-24.04\n");
    expect(first.reason).toBe("why");
    const [parted] = hostedPins(
      "jobs:\n  job:\n    name: Job\n    # why\n\n    runs-on: ubuntu-24.04\n",
    );
    expect(parted.reason).toBeUndefined();
  });

  it("sees no pin in a job that follows the selected target or reuses an anchor", () => {
    const target =
      "${{ needs.runner-target.outputs.target == 'self' && 'self-hosted' || 'ubuntu-24.04' }}";
    expect(hostedPins(`jobs:\n  a:\n    runs-on: ${target}\n  b:\n    runs-on: *runner\n`)).toEqual(
      [],
    );
  });
});

describe("select-runner resolves the requested fleet", () => {
  const script = (() => {
    const text = readRepoFile(ACTION);
    const start = text.indexOf("      run: |\n") + "      run: |\n".length;
    return text
      .slice(start)
      .split("\n")
      .map((line) => line.replace(/^ {8}/, ""))
      .join("\n");
  })();

  const resolve = (target) => {
    const output = path.join(
      process.env.TMPDIR ?? "/tmp",
      `select-runner-${process.pid}-${Math.random()}`,
    );
    const quoted = script.replace(/'/g, "'\\''");
    return sh(
      `GITHUB_OUTPUT=${output} ACTIONS_RUNNER_TARGET="$T" sh -c '${quoted}'; s=$?; cat ${output} 2>/dev/null; rm -f ${output}; exit $s`,
      { env: { T: target } },
    );
  };

  it("selects GitHub-hosted runners for github-hosted", () => {
    const result = resolve("github-hosted");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("target=github");
  });

  it("selects the self-hosted fleet for self-hosted", () => {
    const result = resolve("self-hosted");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("target=self");
  });

  it("fails, telling the reader to set the repository variable, when none is requested", () => {
    const result = resolve("");
    expect(result.status).not.toBe(0);
    expect(result.stdout).not.toContain("target=");
    expect(result.stdout).toMatch(/ACTIONS_RUNNER_TARGET/);
    expect(result.stdout).toMatch(/repository variable/i);
  });

  it("fails on any other value", () => {
    const result = resolve("ubuntu-latest");
    expect(result.status).not.toBe(0);
    expect(result.stdout).not.toContain("target=");
  });
});
