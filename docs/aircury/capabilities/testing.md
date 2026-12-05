# Testing Capability

> This file is maintained by Aircury AI Framework. Do not edit it directly. Add project-specific rules in FRAMEWORK.local.md.

Testing standards plus curated Playwright and E2E testing skills

## Framework Rules

## Testing Strategy

Automated tests are required for behaviour that matters. The test suite should be fast at the bottom, realistic at the boundaries, and selective with full end-to-end coverage.

### TDD Workflow

Testing includes a red -> green -> refactor workflow by default.

Work in vertical slices:

1. Write one failing test for one observable behaviour.
2. Implement the minimum code needed to pass.
3. Refactor while keeping tests green.
4. Repeat.

Do not batch all tests first. Do not batch all implementation first.

### Coverage Model

- Write unit tests for domain logic, pure functions, transformations, policies, and other isolated behaviour with meaningful branching.
- Write integration tests for persistence adapters, HTTP handlers, messaging flows, and other boundary-crossing behaviour.
- Test application use cases through their ports. In-memory fakes of those ports are allowed when each fake passes the same contract tests as the real adapter; the wiring is then covered end to end through the transport layer.
- Write end-to-end tests only for critical user journeys, production wiring, and regressions that cannot be trusted at lower levels alone.
- Prefer a balanced test pyramid over a top-heavy suite of slow UI tests.

### Test Level and Overlap

These two rules are mandatory, both for new tests and for the tests a change touches:

- **Test each behaviour at the lowest level that can prove it.** A unit test comes before an integration test, and an integration test before an end-to-end or browser test. A test at integration or browser level must be one no lower level can replace. A browser test proves only what needs a browser or the whole stack: that the pieces are wired together on a real page (one path per journey), layout, focus and keyboard, real navigation, storage across reloads, real media and devices. The variations of a rule (each validation message, each permission case, each edge case) are tested at the lower level; the higher test checks the wiring once.
- **No two tests prove the same behaviour.** When a change adds a test that proves what an existing test proves at a higher level, the same change trims the higher test to what only it proves, or deletes it. A deleted or trimmed test names the test that keeps its behaviour, and no behaviour loses its last test. A regression test for a confirmed bug is kept, at the lowest level that reproduces the bug.

A change applies the second rule to the tests its own work makes redundant; cleaning up an area the change otherwise leaves alone is separate work.

Ratio guide for a healthy suite:

- Unit: roughly 70%
- Integration: roughly 20%
- E2E: roughly 10%

Treat these as steering ratios, not coverage gates.

### Frontend Defaults

When the project has a frontend, prefer this default toolchain unless the repository already standardises on something else:

- **Vitest** for unit and component-level execution.
- **Testing Library** for behaviour-driven UI tests through accessible queries.
- **Playwright** for browser-level end-to-end coverage.

Frontend testing rules:

- Test user-observable behaviour, not component internals.
- Prefer Testing Library queries by role, label, and visible text before falling back to test IDs.
- Keep Playwright focused on high-value journeys such as authentication, checkout, onboarding, critical CRUD flows, or cross-page regressions.
- Avoid large snapshot suites with low signal.

### Backend Defaults

Backend services must always include:

- **Unit tests** for domain behaviour and isolated business rules.
- **Integration tests** for adapters, data access, transport layers, and boundary contracts.

Language and framework-specific tools may vary by repository, but these expectations do not.

### Test Quality Rules

- Structure tests with a clear Given-When-Then or Arrange-Act-Assert flow.
- Name tests by observable outcome, ideally in a `should ... when ...` style.
- Prefer real collaborators inside the boundary under test and mock only true external systems or uncontrollable side effects.
- A port may be replaced by an in-memory fake when one shared contract test suite runs against both the fake and the real adapter: the fake then cannot drift from what the adapter does. Never mock the project's own code without that guarantee: a mock that returns what the test expects proves nothing about the real collaborator.
- Keep each test isolated and independent. No test may depend on another test's execution order or data.
- Keep fixtures small and intention-revealing.
- Prefer deterministic tests with controlled inputs, clocks, randomness, and network boundaries.
- Avoid sleep-based timing assertions and other timeout-driven checks unless time is the behaviour under test.
- Make regressions reproducible with a focused failing test before fixing the bug.
- Keep the fast-feedback layer fast enough to run on every commit locally and in CI.
- Ensure tests can run reliably in CI without hidden local prerequisites.
- Do not ship features that only have manual verification when automated coverage is feasible.

## Agent Operating Rules

- Testing strategy is enabled. You MUST test each behaviour at the lowest level that can prove it: unit before integration, integration before end-to-end or browser. A browser test proves only wiring (one path per journey) and what needs a real browser; the variations of a rule belong to the lower level.
- No two tests may prove the same behaviour. When a change adds a test that proves what an existing test proves at a higher level, trim the higher test to what only it proves, or delete it, naming the test that keeps the behaviour.
- Write the failing test first when automated coverage is feasible.
- Prefer a test pyramid with many unit tests, fewer integration tests, and only a small number of critical E2E tests.
- Frontend code should default to Vitest for unit or component tests, Testing Library for user-facing UI behaviour, and Playwright for critical end-to-end journeys unless the repo already enforces another stack.
- Backend code MUST include unit tests and integration tests, even when the exact framework varies by language.
- Structure tests clearly with Given-When-Then or Arrange-Act-Assert.
- Prefer behaviour-focused assertions through public interfaces and accessible UI queries over internal implementation checks.
- Keep tests isolated, deterministic, and fast enough for regular local execution and CI.
- Add or update regression coverage for every confirmed bug when automated testing is feasible.
