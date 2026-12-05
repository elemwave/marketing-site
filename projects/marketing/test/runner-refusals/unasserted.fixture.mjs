// Planted for scripts/unit-test-refusals.test.mjs: a test making no assertion the unit run must refuse.
import { expect, it } from "vitest";

it("makes an assertion", () => {
  expect(1).toBe(1);
});

it("makes no assertion", () => {});

it.skip("is skipped without an assertion", () => {});
