import { spawnSync } from 'child_process';
import { mkdtempSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import * as path from 'path';

/**
 * The infrastructure run's refusal (EWM-232): `require-assertions.ts`, listed
 * in `jest.config.js` as `setupFilesAfterEnv`, shown by Jest itself.
 *
 * The planted fixture is outside the run's `testMatch`, so only this test runs
 * it: a child Jest loads the project's configuration, narrowed to the fixture,
 * and its own JSON report is read back.
 */
const infraRoot = path.resolve(__dirname, '..');
const fixture = path.join(__dirname, 'runner-refusals', 'unasserted.fixture.ts');

/** The child Jest compiles the fixture through ts-jest before it runs. */
const CHILD_RUN_ALLOWANCE_MS = 60_000;

type AssertionResult = { title: string; status: string; failureMessages: string[] };
type JestReport = { testResults: { name: string; assertionResults: AssertionResult[] }[] };

let reportDir: string;

beforeAll(() => {
    reportDir = mkdtempSync(path.join(tmpdir(), 'require-assertions-'));
});

afterAll(() => {
    rmSync(reportDir, { recursive: true, force: true });
});

function runFixture(): { exitStatus: number | null; outcome: (title: string) => { status?: string; message: string } } {
    const outputFile = path.join(reportDir, 'report.json');
    // This run's worker marker is dropped so the child is an ordinary run.
    const env = { ...process.env };
    delete env.JEST_WORKER_ID;
    const child = spawnSync(
        process.execPath,
        [require.resolve('jest/bin/jest'), '--roots', path.dirname(fixture), '--testMatch', '**/*.fixture.ts', '--json', '--outputFile', outputFile],
        { cwd: infraRoot, env, encoding: 'utf8' },
    );
    const report: JestReport = JSON.parse(readFileSync(outputFile, 'utf8'));
    const results = report.testResults.find(({ name }) => name === fixture)?.assertionResults ?? [];

    return {
        exitStatus: child.status,
        outcome: (title) => {
            const result = results.find((test) => test.title === title);

            return { status: result?.status, message: result?.failureMessages.join('\n') ?? '' };
        },
    };
}

it(
    'passes an asserting test, refuses an assertion-free one by name, and leaves a skip unjudged',
    () => {
        const { exitStatus, outcome } = runFixture();

        expect(outcome('makes an assertion').status).toBe('passed');
        expect(outcome('makes no assertion')).toEqual({
            status: 'failed',
            message: expect.stringContaining('Expected at least one assertion to be called but received none.'),
        });
        expect(outcome('is skipped without an assertion').status).toBe('pending');
        expect(exitStatus).not.toBe(0);
    },
    CHILD_RUN_ALLOWANCE_MS,
);
