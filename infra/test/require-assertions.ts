// Jest's equivalent of Vitest's `expect.requireAssertions`: a test that makes
// no assertion fails, so it is never counted as covering what it touches.
// A skipped test never runs its hooks, so it is not judged.
beforeEach(() => {
  expect.hasAssertions();
});
