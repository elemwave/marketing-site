import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOT, sh } from './sh.js';

const DECIDE = path.join(ROOT, 'scripts/package-cache-dir.sh');
const PROJECT_DIR = 'elemwave-marketing-npm';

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
