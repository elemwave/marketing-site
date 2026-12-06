// Jest's equivalent of Vitest's `expect.requireAssertions`: a test that makes
// no assertion fails, so it is never counted as covering what it touches.
// A skipped test never runs its hooks, so it is not judged; nor is a
// `concurrent` one, for which Jest runs no `beforeEach` (a recorded deviation).
beforeEach(() => {
  expect.hasAssertions();
});
