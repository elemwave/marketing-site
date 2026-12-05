import { describe, expect, it } from 'vitest';
import { executableLines, readRepoFile } from './sh.js';

/**
 * The two static checks (make lint-shell, make lint-workflows) must judge the
 * same tree wherever they run from. The Node image has no `make`, so these read
 * the Makefile and the wrapper as text, as container-identity.test.js does.
 */
describe('the static checks read the whole tree unless a person narrows them', () => {
  // A FILES given to the outer make of `make ci`, `make cheap-tier` or
  // `make ci-stage` reaches the make the gate starts (MAKELEVEL above 0) as a
  // command-line variable too, so only a make started by hand may narrow.
  it('narrows only a make started by hand, never the nested make of the gate', () => {
    const lines = executableLines(readRepoFile('Makefile')).filter((line) =>
      line.startsWith('lint-shell lint-workflows: export CHECK_FILES'),
    );

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('$(filter 0,$(MAKELEVEL))');
    expect(lines[0]).toContain('$(filter command line,$(origin FILES))');
  });

  // actionlint reads .github/actionlint.yaml, and finds .github/actionlint.yml
  // itself, and a config file can ignore any finding for the whole repository.
  it('runs actionlint with no configuration file from the tree', () => {
    const script = executableLines(readRepoFile('scripts/check-workflows.sh')).join('\n');

    expect(script).toContain('actionlint -config-file /dev/null -- "$@"');
    expect(script).not.toMatch(/actionlint\.ya?ml/);
  });
});
