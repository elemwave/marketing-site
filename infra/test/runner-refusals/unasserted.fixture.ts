// Planted for test/require-assertions.test.ts: a test making no assertion the infrastructure run must refuse.
it('makes an assertion', () => {
    expect(1).toBe(1);
});

it('makes no assertion', () => {});

it.skip('is skipped without an assertion', () => {});
