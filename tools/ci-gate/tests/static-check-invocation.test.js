import { describe, expect, it } from 'vitest';
import { executableLines, readRepoFile } from './sh.js';

/**
 * The gate's stages, the two static checks (make lint-shell, make
 * lint-workflows) among them, must judge the same tree wherever they run from.
 * The Node image has no `make`, so these read the Makefile and the wrapper as
 * text, as container-identity.test.js does.
 */
describe('every gate stage reads the whole tree, whatever the outer make was given', () => {
  // `make ci`, `make cheap-tier` and `make ci-stage` start each stage in a make
  // of their own (MAKELEVEL above 0), which a FILES or PATHS given to the outer
  // make reaches from its command line or its environment alike. CHECK_FILES is
  // what the two static checks read, and a make started by hand sets it from
  // FILES, so an outer make's own CHECK_FILES must not narrow them either.
  it('empties FILES, PATHS and CHECK_FILES in a make another make started, before any line reads them', () => {
    const lines = executableLines(readRepoFile('Makefile'));
    const guard = lines.indexOf('ifneq ($(MAKELEVEL),0)');
    const firstReader = lines.findIndex((line) =>
      /\$\((?:(?:origin|value) )?(?:FILES|PATHS|CHECK_FILES)\)/.test(line),
    );

    expect(guard).toBeGreaterThanOrEqual(0);
    expect(lines.slice(guard + 1, guard + 5)).toEqual([
      'override FILES :=',
      'override PATHS :=',
      'override CHECK_FILES :=',
      'endif',
    ]);
    expect(firstReader).toBeGreaterThan(guard);
  });
});

describe('the static checks read the whole tree unless a person narrows them', () => {
  // The guard above empties FILES in the gate's own make, so this line only
  // tells a FILES typed on make's command line from one left in the
  // environment, which narrows neither check.
  it('narrows only on a FILES given on the command line of a make started by hand', () => {
    const lines = executableLines(readRepoFile('Makefile')).filter((line) =>
      line.startsWith('lint-shell lint-workflows: export CHECK_FILES'),
    );

    expect(lines).toEqual([
      'lint-shell lint-workflows: export CHECK_FILES := $(if $(filter command line,$(origin FILES)),$(value FILES))',
    ]);
  });

  // actionlint reads .github/actionlint.yaml, and finds .github/actionlint.yml
  // itself, and a config file can ignore any finding for the whole repository.
  it('runs actionlint with no configuration file from the tree', () => {
    const script = executableLines(readRepoFile('scripts/check-workflows.sh')).join('\n');

    expect(script).toContain('actionlint -config-file /dev/null -- "$@"');
    expect(script).not.toMatch(/actionlint\.ya?ml/);
  });
});
