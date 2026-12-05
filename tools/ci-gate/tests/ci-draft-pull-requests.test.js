import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ROOT, readRepoFile } from './sh.js';

// tools/ has no node_modules of its own, so the YAML parser comes from the
// marketing workspace, which declares it as a development dependency.
const { parse } = createRequire(path.join(ROOT, 'projects/marketing/package.json'))('yaml');

const workflow = parse(readRepoFile('.github/workflows/ci.yml'));

describe("CI's concurrency group", () => {
  it('is made of the workflow, the head repository, the branch and the event, and cancels the run in progress', () => {
    expect(workflow.concurrency).toEqual({
      group:
        '${{ github.workflow }}-${{ github.event.pull_request.head.repo.full_name || github.repository }}-${{ github.head_ref || github.ref_name }}-${{ github.event_name }}',
      'cancel-in-progress': true,
    });
  });
});
