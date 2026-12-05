import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ROOT, executableLines, readRepoFile, shAsync } from './sh.js';

/**
 * Time allowance, in milliseconds, for one knip run over a one-file sandbox.
 * Alone it takes about a second; the full gate runs the suites side by side,
 * so the allowance stays well above that, and finite, so a hung run still fails.
 */
const KNIP_TIMEOUT_MS = 60_000;

/** The knip the app workspace's lock file installs: the one `make lint` runs. */
const KNIP = path.join(ROOT, 'projects/marketing/node_modules/.bin/knip');

/** The flags `make lint` runs knip with, over each manifest. */
const KNIP_FLAGS = '--dependencies --treat-config-hints-as-errors';

/** The executable recipe lines of one Makefile target. */
function recipe(target) {
  const lines = readRepoFile('Makefile').split('\n');
  const start = lines.findIndex((line) => line.startsWith(`${target}:`));
  expect(start).toBeGreaterThanOrEqual(0);
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (!line.startsWith('\t')) break;
    body.push(line);
  }
  return executableLines(body.join('\n'));
}

let sandboxes = [];

/** A disposable package directory holding `files`, named by path. */
function sandbox(files) {
  const dir = mkdtempSync(path.join(tmpdir(), 'unused-packages-'));
  for (const [name, text] of Object.entries(files)) {
    writeFileSync(path.join(dir, name), text);
  }
  sandboxes.push(dir);
  return dir;
}

function manifest(fields) {
  return JSON.stringify({ name: 'sandbox', version: '0.0.0', main: 'index.js', ...fields });
}

afterEach(() => {
  for (const dir of sandboxes) rmSync(dir, { recursive: true, force: true });
  sandboxes = [];
});

describe('unused packages in the manifests', () => {
  it("runs knip's dependency checks over both manifests in make lint, after the workspace install guard", () => {
    const body = recipe('lint');
    const guard = body.indexOf(
      "\t$(repo-run) 'sh scripts/require-workspace-dependencies.sh projects/marketing infra'",
    );
    const app = body.indexOf(`\t$(repo-run) 'cd projects/marketing && node_modules/.bin/knip ${KNIP_FLAGS}'`);
    const infra = body.indexOf(
      `\t$(repo-run) 'cd infra && ../projects/marketing/node_modules/.bin/knip ${KNIP_FLAGS}'`,
    );
    expect(guard).toBeGreaterThanOrEqual(0);
    expect(app).toBeGreaterThan(guard);
    expect(infra).toBeGreaterThan(guard);
  });

  it('declares knip at an exact version, so the lint runs the release the lock file records', () => {
    const { devDependencies } = JSON.parse(readRepoFile('projects/marketing/package.json'));
    expect(devDependencies.knip).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('fails on a declared package nothing references, naming the package and the manifest', async () => {
    const dir = sandbox({
      'package.json': manifest({ dependencies: { 'left-pad': '1.3.0' } }),
      'index.js': 'module.exports = 1;\n',
    });
    const { status, stdout } = await shAsync(`${KNIP} ${KNIP_FLAGS}`, { cwd: dir, timeout: KNIP_TIMEOUT_MS });
    expect(status).not.toBe(0);
    expect(stdout).toMatch(/Unused dependencies/);
    expect(stdout).toMatch(/left-pad\s+package\.json/);
  }, KNIP_TIMEOUT_MS);

  it('fails on an excuse that no longer matches any package, naming it', async () => {
    const dir = sandbox({
      'package.json': manifest({}),
      'index.js': 'module.exports = 1;\n',
      'knip.jsonc': '{\n  // Excused for a reason that no longer holds.\n  "ignoreDependencies": ["left-pad"]\n}\n',
    });
    const { status, stdout, stderr } = await shAsync(`${KNIP} ${KNIP_FLAGS}`, {
      cwd: dir,
      timeout: KNIP_TIMEOUT_MS,
    });
    expect(status).not.toBe(0);
    // knip prints its configuration hints on stderr, its findings on stdout.
    expect(`${stdout}${stderr}`).toMatch(/left-pad\s+Remove from knip\.jsonc/);
  }, KNIP_TIMEOUT_MS);

  it('gives every excused package a reason beside it', () => {
    const lines = readRepoFile('projects/marketing/knip.jsonc').split('\n');
    const start = lines.findIndex((line) => /"ignoreDependencies"\s*:/.test(line));
    expect(start).toBeGreaterThanOrEqual(0);
    const entries = [];
    for (let index = start + 1; index < lines.length && !/^\s*\]/.test(lines[index]); index += 1) {
      if (/^\s*"/.test(lines[index])) entries.push(index);
    }
    expect(entries.length).toBeGreaterThan(0);
    for (const index of entries) {
      expect(lines[index - 1], `no reason above ${lines[index].trim()}`).toMatch(/^\s*\/\/\s*\S/);
    }
  });
});
