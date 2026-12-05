import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOT, executableLines, readRepoFile, sh } from './sh.js';

const DECIDE = path.join(ROOT, 'scripts/package-cache-dir.sh');
const PROJECT_DIR = 'elemwave-marketing-npm';

/** The recipe lines of one Makefile target: the tab-indented lines after its rule line. */
function recipe(target) {
  const lines = readRepoFile('Makefile').split('\n');
  const start = lines.findIndex((line) => line.startsWith(`${target}:`));
  expect(start).toBeGreaterThanOrEqual(0);
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (!line.startsWith('\t')) break;
    body.push(line);
  }
  return body;
}

describe('the shared package cache decision', () => {
  let scratch;

  /** Runs the decision with the root given (or, for `undefined`, with the variable removed). */
  function decide(root) {
    const assign = root === undefined ? 'env -u OVERBOARDS_PACKAGE_CACHE_DIR' : `OVERBOARDS_PACKAGE_CACHE_DIR='${root}'`;
    return sh(`${assign} sh "${DECIDE}"`);
  }

  beforeEach(() => {
    scratch = mkdtempSync(path.join(tmpdir(), 'package-cache-'));
  });

  afterEach(() => {
    chmodSync(scratch, 0o755);
    rmSync(scratch, { recursive: true, force: true });
  });

  it('prints nothing and succeeds when no root is named', () => {
    const result = decide(undefined);

    expect(result).toEqual({ stdout: '', stderr: '', status: 0 });
  });

  it('prints nothing and succeeds for an empty root', () => {
    const result = decide('');

    expect(result).toEqual({ stdout: '', stderr: '', status: 0 });
  });

  it('creates the project directory under a writable root and prints its path', () => {
    const root = path.join(scratch, 'cache');
    const result = decide(root);

    expect(result).toEqual({ stdout: `${root}/${PROJECT_DIR}\n`, stderr: '', status: 0 });
    expect(existsSync(path.join(root, PROJECT_DIR))).toBe(true);
  });

  it('prints the same directory on a second call over the same root', () => {
    const first = decide(scratch);
    const second = decide(scratch);

    expect(second).toEqual({ stdout: `${scratch}/${PROJECT_DIR}\n`, stderr: '', status: 0 });
    expect(second).toEqual(first);
  });

  it('skips a root beneath a regular file with one line on standard error naming it, and still succeeds', () => {
    writeFileSync(path.join(scratch, 'file'), '');
    const root = path.join(scratch, 'file', 'cache');
    const result = decide(root);

    expect(result.status).toBe(0);
    expect(result.stdout).toBe('');
    expect(result.stderr.split('\n').filter(Boolean)).toHaveLength(1);
    expect(result.stderr).toContain(root);
    expect(result.stderr).toMatch(/shared package cache is not used/);
  });

  // Runs as root too: nobody, root included, can make a directory where a regular file stands.
  it('skips with the line once the project directory of a root that was usable is no longer a directory', () => {
    expect(decide(scratch).stdout).toBe(`${scratch}/${PROJECT_DIR}\n`);
    rmSync(path.join(scratch, PROJECT_DIR), { recursive: true });
    writeFileSync(path.join(scratch, PROJECT_DIR), '');
    const result = decide(scratch);

    expect(result.status).toBe(0);
    expect(result.stdout).toBe('');
    expect(result.stderr.split('\n').filter(Boolean)).toHaveLength(1);
    expect(result.stderr).toContain(scratch);
    expect(result.stderr).toMatch(/shared package cache is not used/);
  });

  // Root writes anything, so a directory made unwritable stays writable to it.
  it.skipIf(process.getuid?.() === 0)('skips with the line once a root that was usable can no longer be written', () => {
    expect(decide(scratch).stdout).toBe(`${scratch}/${PROJECT_DIR}\n`);
    chmodSync(path.join(scratch, PROJECT_DIR), 0o555);
    const result = decide(scratch);

    expect(result.status).toBe(0);
    expect(result.stdout).toBe('');
    expect(result.stderr.split('\n').filter(Boolean)).toHaveLength(1);
    expect(result.stderr).toContain(scratch);
    chmodSync(path.join(scratch, PROJECT_DIR), 0o755);
  });
});

describe('the make-driven installs take the shared package cache', () => {
  const makefile = () => executableLines(readRepoFile('Makefile'));
  const body = (target) => executableLines(recipe(target).join('\n')).join('\n');
  /** The command of deps-workspace that installs, rather than heals or checks, with its continuation lines. */
  const workspaceInstall = () => {
    const lines = body('deps-workspace').split('\n');
    const end = lines.findIndex((line) => /ensure-app-dependencies\.sh(?! --check)/.test(line));
    let start = end;
    while (start > 0 && lines[start - 1].endsWith('\\')) start -= 1;
    return lines.slice(start, end + 1).join('\n');
  };

  it('decides the cache once, inside the guard for a named root, and exports the decided directory', () => {
    const lines = makefile();
    const guard = lines.indexOf('ifneq ($(value OVERBOARDS_PACKAGE_CACHE_DIR),)');
    const decisions = lines.flatMap((line, index) => (line.includes('scripts/package-cache-dir.sh') ? [index] : []));
    const end = lines.indexOf('endif', guard);

    expect(guard).toBeGreaterThanOrEqual(0);
    expect(decisions).toHaveLength(1);
    expect(decisions[0]).toBeGreaterThan(guard);
    expect(decisions[0]).toBeLessThan(end);
    expect(lines[decisions[0]]).toMatch(/^PACKAGE_CACHE_NPM_DIR := \$\(shell sh scripts\/package-cache-dir\.sh\)$/);
    expect(lines).toContain('export PACKAGE_CACHE_NPM_DIR');
  });

  /** The lines of the decision block, from its guard to the guard's own closing `endif`. */
  const decisionBlock = () => {
    const lines = makefile();
    const guard = lines.indexOf('ifneq ($(value OVERBOARDS_PACKAGE_CACHE_DIR),)');
    let depth = 0;
    for (let index = guard; index < lines.length; index += 1) {
      if (/^if(n?eq|n?def) /.test(lines[index])) depth += 1;
      if (lines[index] === 'endif' && --depth === 0) return lines.slice(guard, index + 1);
    }
    return [];
  };

  it('empties the root for the commands it starts when the decision found it unusable', () => {
    const block = decisionBlock();
    const decision = block.findIndex((line) => line.includes('scripts/package-cache-dir.sh'));
    const unusable = block.indexOf('ifeq ($(PACKAGE_CACHE_NPM_DIR),)');

    expect(unusable).toBeGreaterThan(decision);
    expect(block[unusable + 1]).toBe('override OVERBOARDS_PACKAGE_CACHE_DIR :=');
    expect(block[unusable + 2]).toBe('endif');
  });

  it('empties the decided directory when no root is named, so an inherited one never reaches a recipe', () => {
    const block = decisionBlock();
    const otherwise = block.lastIndexOf('else');

    expect(otherwise).toBeGreaterThan(block.indexOf('ifeq ($(PACKAGE_CACHE_NPM_DIR),)') + 2);
    expect(block.slice(otherwise + 1, -1)).toEqual(['PACKAGE_CACHE_NPM_DIR :=']);
  });

  it('install keeps its downloads in the cache and prefers it', () => {
    expect(body('install')).toMatch(/docker compose run --rm \$\(npm-cache-run\) \$\{s\} npm ci --prefer-offline$/);
  });

  it('deps carries the cache options', () => {
    expect(body('deps')).toMatch(/docker compose run --rm -T \$\(npm-cache-run\) \$\{s\} sh -s < scripts\/ensure-app-dependencies\.sh/);
  });

  it("deps-workspace's install line carries the cache options", () => {
    const install = workspaceInstall();

    expect(install).toMatch(/\$\(npm-cache-run\)/);
    expect(install).not.toMatch(/\$\(repo-run\)/);
  });

  it('every make-driven install that takes the cache runs as the identity make exports', () => {
    const compose = executableLines(readRepoFile('docker-compose.yml')).join('\n');
    const appService = compose.slice(compose.indexOf('  app:'), compose.indexOf('\n  nginx:'));
    const install = workspaceInstall();

    expect(appService).toMatch(/^ {4}user: '\$\{HOST_UID:-0\}:\$\{HOST_GID:-0\}'$/m);
    expect(body('install')).toMatch(/docker compose run .*\$\(npm-cache-run\) \$\{s\}/);
    expect(body('deps')).toMatch(/docker compose run .*\$\(npm-cache-run\) \$\{s\}/);
    expect(install).toMatch(/docker run --rm -u \$\(HOST_UID\):\$\(HOST_GID\) .*\$\(npm-cache-run\)/s);
  });
});

// Read as text: the script is bash, and the Node image these tests run in carries no bash.
describe('the duplication check keeps jscpd in the shared package cache', () => {
  const script = () => executableLines(readRepoFile('scripts/check-duplication-budgets.sh')).join('\n');
  /** Each `docker run` command of the script, with its continuation lines. */
  const runs = () =>
    script()
      .split(/(?=^ *(?:if ! )?docker run )/m)
      .filter((part) => /^ *(?:if ! )?docker run /.test(part));
  const jscpdRun = () => runs().find((run) => run.includes('jscpd@'));
  /** The branch the script takes where the Makefile decided a cache. */
  const decidedBranch = () => /^if \[\[ -n "\$\{PACKAGE_CACHE_NPM_DIR:-\}" \]\]; then\n([\s\S]*?)^fi$/m.exec(script());

  it('the jscpd run mounts the decided cache and keeps /tmp/.npm without one', () => {
    expect(script()).toMatch(/^jscpd_cache=\(-e npm_config_cache=\/tmp\/\.npm\)$/m);
    expect(decidedBranch()?.[1]).toMatch(
      /^ {4}jscpd_cache=\(-v "\$PACKAGE_CACHE_NPM_DIR:\/package-cache" -e npm_config_cache=\/package-cache\)$/m,
    );
    expect(jscpdRun()).toMatch(/^ {4}"\$\{jscpd_cache\[@\]\}" \\$/m);
    expect(jscpdRun()).not.toMatch(/npm_config_cache=/);
  });

  it('the jscpd run prefers the cache for npx', () => {
    expect(jscpdRun()).toMatch(/npx --yes --prefer-offline "jscpd@\$JSCPD_VERSION"/);
  });

  it('the jscpd run takes the host identity only where a cache is decided', () => {
    expect(script()).toMatch(/^jscpd_user="\$\(id -u\):\$\(id -g\)"$/m);
    expect(decidedBranch()?.[1]).toMatch(/^ {4}jscpd_user="\$\{HOST_UID:-\$\(id -u\)\}:\$\{HOST_GID:-\$\(id -g\)\}"$/m);
    expect(jscpdRun()).toMatch(/-u "\$jscpd_user"/);
    const others = runs().filter((run) => !run.includes('jscpd@'));
    expect(others).toHaveLength(2);
    for (const run of others) expect(run).toMatch(/-u "\$\(id -u\):\$\(id -g\)"/);
  });
});

// Read as text, for the same reason: the launcher library is bash and runs docker.
describe('the red-run fill takes the shared package cache', () => {
  const library = () => executableLines(readRepoFile('scripts/red-run/lib.sh')).join('\n');
  /** The body of one shell function of the library. */
  const fn = (name) => new RegExp(`^${name}\\(\\) \\{\\n([\\s\\S]*?)^\\}$`, 'm').exec(library())?.[1] ?? '';

  it("the red-run fill decides its cache with the project's script from its own tree", () => {
    const decide = fn('red_run_npm_cache');

    expect(fn('red_run_fill_modules')).toMatch(/^ {4}red_run_npm_cache$/m);
    expect(decide).toMatch(/\[ -f "\$RED_RUN_TREE\/scripts\/package-cache-dir\.sh" \] \|\| return 0/);
    expect(decide).toMatch(/dir="\$\(sh "\$RED_RUN_TREE\/scripts\/package-cache-dir\.sh"\)"/);
  });

  it('the red-run fill checks the cache can be written by its own identity before using it', () => {
    const decide = fn('red_run_npm_cache');
    const check = decide.indexOf('test -w /package-cache');
    const use = decide.indexOf('RED_RUN_NPM_CACHE=(-v');

    expect(decide).toMatch(/docker run --rm -u "\$RED_RUN_UID:\$RED_RUN_GID" -v "\$dir:\/package-cache" "\$RED_RUN_IMAGE" \\\n\s+test -w \/package-cache/);
    expect(decide).toMatch(/printf 'red-run: [^']*%s[^']*the shared package cache is not used\.\\n' "\$dir"[^\n]*>&2/);
    expect(check).toBeGreaterThanOrEqual(0);
    expect(use).toBeGreaterThan(check);
  });

  it('the red-run fill passes the cache options and --prefer-offline to npm ci', () => {
    expect(fn('red_run_npm_cache')).toMatch(
      /^ {4}RED_RUN_NPM_CACHE=\(-v "\$dir:\/package-cache" -e npm_config_cache=\/package-cache\)$/m,
    );
    expect(fn('red_run_fill_modules')).toMatch(
      /docker run --rm -u "\$RED_RUN_UID:\$RED_RUN_GID" -e HOME=\/tmp \$\{RED_RUN_NPM_CACHE\[@\]\+"\$\{RED_RUN_NPM_CACHE\[@\]\}"\} \\\n[^\n]*\n[^\n]*npm ci --prefer-offline --no-audit --no-fund >&2/,
    );
  });
});
