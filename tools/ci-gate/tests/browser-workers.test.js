import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Hosted CI may run the browser suite on more than one worker; every other
 * caller of `make e2e` — the gate at a desk or on an Overboards worker — keeps
 * one. `make e2e` sets `CI` on every machine, so the count arrives through its
 * own variable, `E2E_WORKERS`, which only the CI step names.
 *
 * These cases evaluate `playwright.config.ts`, as browser-retries.test.js does,
 * so the count is judged by what Playwright receives.
 */
async function loadConfig(env) {
  for (const [name, value] of Object.entries(env)) {
    vi.stubEnv(name, value);
  }
  vi.resetModules();
  return (await import('../../../projects/marketing/playwright.config.ts')).default;
}

// Each loading case evaluates `playwright.config.ts` cold: about 2 s alone, and
// past vitest's 5 s default while the gate runs the app and infrastructure
// suites side by side. Finite, so a load that hangs still fails the case.
const COLD_LOAD_TIMEOUT_MS = 90_000;

describe('browser test workers', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('runs one worker when E2E_WORKERS is not named, with CI set', async () => {
    expect((await loadConfig({ CI: '1', E2E_WORKERS: undefined })).workers).toBe(1);
  }, COLD_LOAD_TIMEOUT_MS);

  it('runs one worker when E2E_WORKERS is not named, without CI', async () => {
    expect((await loadConfig({ CI: '', E2E_WORKERS: undefined })).workers).toBe(1);
  }, COLD_LOAD_TIMEOUT_MS);

  it('runs two workers when E2E_WORKERS is 2', async () => {
    expect((await loadConfig({ CI: '1', E2E_WORKERS: '2' })).workers).toBe(2);
  }, COLD_LOAD_TIMEOUT_MS);

  it('refuses a worker count that is empty, zero, negative, fractional, signed, written in exponent form, padded with spaces or not a number', async () => {
    for (const value of ['', '0', '-1', '1.5', '2.0', '+2', '1e1', ' 2 ', 'two']) {
      const refusal = await loadConfig({ CI: '1', E2E_WORKERS: value }).then(
        () => null,
        (error) => error,
      );

      expect(refusal, `E2E_WORKERS=${JSON.stringify(value)} was accepted`).toBeInstanceOf(Error);
      expect(refusal.message).toContain('E2E_WORKERS');
      expect(refusal.message).toContain(JSON.stringify(value));
    }
  }, COLD_LOAD_TIMEOUT_MS);

  it('accepts a zero-padded count as the whole number it spells', async () => {
    expect((await loadConfig({ CI: '1', E2E_WORKERS: '02' })).workers).toBe(2);
  }, COLD_LOAD_TIMEOUT_MS);
});
