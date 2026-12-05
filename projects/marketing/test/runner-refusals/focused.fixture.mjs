// Planted for scripts/unit-test-refusals.test.mjs: a focused test the unit run must refuse.
import { expect, it } from "vitest";

it("runs unfocused", () => {
  expect(1).toBe(1);
});

it.only("runs focused", () => {
  expect(1).toBe(1);
});
